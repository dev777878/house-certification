// ============================================================
// 3D-сцена дома на чистом Three.js (без react-three-fiber —
// меньше зависимостей, проще переносить в мобильное приложение)
// ============================================================
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { BUILDING, STATUS_COLORS } from '../data/seams.js'

const H = BUILDING.floorHeight
const W = BUILDING.sectionWidth
const D = BUILDING.depth
const F = BUILDING.floors
const S = BUILDING.sections
const TOTAL_W = S * W

export class HouseScene {
  constructor(container, { onPickSeam, onHover } = {}) {
    this.container = container
    this.onPickSeam = onPickSeam || (() => {})
    this.onHover = onHover || (() => {})
    this.seams = []
    this.meshes = []
    this.selectedId = null
    this.visibleStatuses = null // Set или null = все

    this._initCore()
    this._initBuilding()
    this._initEvents()
    this._animate()
  }

  _initCore() {
    const w = this.container.clientWidth
    const h = this.container.clientHeight

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x10151c)
    this.scene.fog = new THREE.Fog(0x10151c, 120, 400)

    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 1000)
    this.camera.position.set(TOTAL_W * 0.75, F * H * 0.85, D * 3.2)

    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setSize(w, h)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.container.appendChild(this.renderer.domElement)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, (F * H) / 2, 0)
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02
    this.controls.minDistance = 8
    this.controls.maxDistance = 260
    this.controls.enableDamping = true

    // Свет
    this.scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x30251a, 0.9))
    const sun = new THREE.DirectionalLight(0xfff2dd, 1.6)
    sun.position.set(-60, 90, 50)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.camera.left = -90
    sun.shadow.camera.right = 90
    sun.shadow.camera.top = 90
    sun.shadow.camera.bottom = -90
    this.scene.add(sun)

    // Земля и сетка
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshStandardMaterial({ color: 0x1c262e, roughness: 1 })
    )
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    this.scene.add(ground)
    const grid = new THREE.GridHelper(600, 120, 0x2c3b47, 0x223039)
    grid.position.y = 0.02
    this.scene.add(grid)

    this.raycaster = new THREE.Raycaster()
    this.pointer = new THREE.Vector2()
  }

  _initBuilding() {
    this.buildingGroup = new THREE.Group()
    this.scene.add(this.buildingGroup)
    this.seamGroup = new THREE.Group()
    this.scene.add(this.seamGroup)

    const panelMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.9, metalness: 0.02 })
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x5d6670, roughness: 0.95 })

    for (let s = 0; s < S; s++) {
      const sx = -TOTAL_W / 2 + s * W
      // Секция как единый «объём» панелей (визуальная база)
      const box = new THREE.Mesh(new THREE.BoxGeometry(W - 0.05, F * H, D - 0.05), panelMat)
      box.position.set(sx + W / 2, (F * H) / 2, 0)
      box.castShadow = true
      box.receiveShadow = true
      this.buildingGroup.add(box)

      // Крыша-парапет
      const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.7, D + 0.4), roofMat)
      roof.position.set(sx + W / 2, F * H + 0.35, 0)
      roof.castShadow = true
      this.buildingGroup.add(roof)

      // Козырёк входа (фасад A)
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(4, 0.25, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x454f59 })
      )
      canopy.position.set(sx + W / 2, 3.4, D / 2 + 1.1)
      canopy.castShadow = true
      this.buildingGroup.add(canopy)
    }

    // Межсекционные деформационные швы (во всю высоту)
    for (let i = 1; i < S; i++) {
      const x = -TOTAL_W / 2 + i * W
      for (const z of [D / 2, -D / 2]) {
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, F * H, 0.14),
          new THREE.MeshBasicMaterial({ color: STATUS_COLORS.defect })
        )
        m.position.set(x, (F * H) / 2, z)
        m.userData = { kind: 'info', label: `Деформационный шов секций ${i}/${i + 1}` }
        this.seamGroup.add(m)
      }
    }
  }

  // Загрузка швов из данных
  setSeams(seams) {
    for (const mesh of this.meshes) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    this.seamGroup.remove(...this.meshes)
    this.meshes = []
    this.seams = seams

    for (const seam of seams) {
      const [cx, cy, cz, sx, sy, sz] = seam.segment
      const geo = new THREE.BoxGeometry(sx + 0.04, sy + 0.04, sz + 0.04)
      const mat = new THREE.MeshStandardMaterial({
        color: STATUS_COLORS[seam.status] || 0xffffff,
        emissive: STATUS_COLORS[seam.status] || 0xffffff,
        emissiveIntensity: 0.35,
        roughness: 0.6,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(cx, cy, cz)
      mesh.userData = { kind: 'seam', seam }
      this.seamGroup.add(mesh)
      this.meshes.push(mesh)
    }
    this.applyFilter(this.visibleStatuses)
  }

  applyFilter(statusSetOrNull) {
    this.visibleStatuses = statusSetOrNull
    for (const mesh of this.meshes) {
      const st = mesh.userData.seam.status
      mesh.visible = !statusSetOrNull || statusSetOrNull.has(st)
    }
  }

  setSelected(id) {
    this.selectedId = id
    for (const mesh of this.meshes) {
      const sel = mesh.userData.seam.id === id
      mesh.material.emissiveIntensity = sel ? 1.0 : 0.35
    }
    if (id) {
      const mesh = this.meshes.find((m) => m.userData.seam.id === id)
      if (mesh) this._pulse = { mesh, t: 0 }
    }
  }

  focusOn(id) {
    const mesh = this.meshes.find((m) => m.userData.seam.id === id)
    if (!mesh) return
    const p = mesh.position
    const dir = new THREE.Vector3().subVectors(this.camera.position, this.controls.target).normalize()
    const dist = Math.max(mesh.geometry.parameters?.sy ?? 3, 14) * 2.2
    this._flyTo = {
      target: p.clone(),
      camPos: p.clone().addScaledVector(dir, dist),
      t: 0,
    }
  }

  setView(name) {
    const y = (F * H) / 2
    const views = {
      front: [new THREE.Vector3(0, y, D * 3.4), new THREE.Vector3(0, y, 0)],
      back: [new THREE.Vector3(0, y, -D * 3.4), new THREE.Vector3(0, y, 0)],
      left: [new THREE.Vector3(-TOTAL_W * 1.6, y, 0), new THREE.Vector3(0, y, 0)],
      right: [new THREE.Vector3(TOTAL_W * 1.6, y, 0), new THREE.Vector3(0, y, 0)],
      top: [new THREE.Vector3(0.01, F * H * 3.0, 0.01), new THREE.Vector3(0, 0, 0)],
      iso: [new THREE.Vector3(TOTAL_W * 0.8, F * H * 0.9, D * 3.0), new THREE.Vector3(0, y, 0)],
    }
    const v = views[name]
    if (v) this._flyTo = { target: v[1], camPos: v[0], t: 0 }
  }

  _initEvents() {
    this._onClick = (e) => {
      const hit = this._pick(e)
      if (hit && hit.kind === 'seam') this.onPickSeam(hit.seam)
      else if (hit && hit.kind === 'info') this.onHover({ info: hit.label, x: e.clientX, y: e.clientY })
      else this.onPickSeam(null)
    }
    this._onMove = (e) => {
      const hit = this._pick(e)
      if (hit && hit.kind === 'seam') this.onHover({ seam: hit.seam, x: e.clientX, y: e.clientY })
      else if (hit && hit.kind === 'info') this.onHover({ info: hit.label, x: e.clientX, y: e.clientY })
      else this.onHover(null)
      this.container.style.cursor = hit ? 'pointer' : 'grab'
    }
    this._onResize = () => {
      const w = this.container.clientWidth
      const h = this.container.clientHeight
      this.camera.aspect = w / h
      this.camera.updateProjectionMatrix()
      this.renderer.setSize(w, h)
    }
    this.renderer.domElement.addEventListener('click', this._onClick)
    this.renderer.domElement.addEventListener('mousemove', this._onMove)
    window.addEventListener('resize', this._onResize)
  }

  _pick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hits = this.raycaster.intersectObjects([...this.meshes, ...this.seamGroup.children], false)
    for (const h of hits) {
      if (h.object.visible && h.object.userData.kind) return h.object.userData
    }
    return null
  }

  _animate() {
    this._raf = requestAnimationFrame(() => this._animate())
    const dt = 1 / 60

    if (this._flyTo) {
      this._flyTo.t += dt * 1.6
      const k = Math.min(this._flyTo.t, 1)
      const ease = 1 - Math.pow(1 - k, 3)
      this.camera.position.lerp(this._flyTo.camPos, ease * 0.15)
      this.controls.target.lerp(this._flyTo.target, ease * 0.15)
      if (k >= 1) this._flyTo = null
    }

    if (this._pulse) {
      this._pulse.t += dt
      this._pulse.mesh.material.emissiveIntensity = 0.8 + Math.sin(this._pulse.t * 6) * 0.35
      if (this._pulse.t > 2.4) {
        this._pulse.mesh.material.emissiveIntensity = 1.0
        this._pulse = null
      }
    }

    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    cancelAnimationFrame(this._raf)
    this.renderer.domElement.removeEventListener('click', this._onClick)
    this.renderer.domElement.removeEventListener('mousemove', this._onMove)
    window.removeEventListener('resize', this._onResize)
    this.controls.dispose()
    this.renderer.dispose()
    this.container.removeChild(this.renderer.domElement)
  }
}
