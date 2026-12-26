// ============================================================
// 3D-сцена дома на чистом Three.js (без react-three-fiber —
// меньше зависимостей, проще переносить в мобильное приложение)
// ============================================================
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { BUILDING, STATUS_COLORS } from '../data/seams.js'
import { SITE, FOOTPRINT, windowLayout } from '../data/building-geometry.js'

const H = BUILDING.floorHeight
const W = BUILDING.sectionWidth
const D = BUILDING.depth
const F = BUILDING.floors
const S = BUILDING.sections
const TOTAL_W = S * W // 62.8 м — реальная длина дома (OSM)
const ROT = THREE.MathUtils.degToRad(SITE.rotationDeg) // ориентация по OSM

// Кольцевая форма для парапета: внешний контур + отверстие
function makeRingShape() {
  const o = 0.35
  const outer = new THREE.Shape()
  FOOTPRINT.forEach(([x, z], i) => {
    const ex = x < 0 ? x - o : x + o
    const ez = z < 0 ? z - o : z + o
    i === 0 ? outer.moveTo(ex, ez) : outer.lineTo(ex, ez)
  })
  outer.closePath()
  const hole = new THREE.Path()
  FOOTPRINT.forEach(([x, z], i) => (i === 0 ? hole.moveTo(x, z) : hole.lineTo(x, z)))
  hole.closePath()
  outer.holes.push(hole)
  return outer
}

// Оконный проём: тёмное «стекло» + светлая рама-обрамление
function addWindow(group, mat, [x, y, z], w, h, rotY) {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.rotation.y = rotY
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, h + 0.28, 0.06), new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.8 }))
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), mat)
  glass.position.z = 0.03
  g.add(frame, glass)
  group.add(g)
}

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
    this.camera.position.set(TOTAL_W * 0.75, F * H * 1.6, D * 4.2)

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
    this.controls.maxDistance = 320
    this.controls.enableDamping = true

    // Свет
    this.scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x30251a, 0.9))
    const sun = new THREE.DirectionalLight(0xfff2dd, 1.6)
    sun.position.set(-60, 90, 50)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.camera.left = -110
    sun.shadow.camera.right = 110
    sun.shadow.camera.top = 110
    sun.shadow.camera.bottom = -110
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
    // Общая группа дома — повёрнута на реальный азимут (OSM)
    this.houseGroup = new THREE.Group()
    this.houseGroup.rotation.y = ROT
    this.scene.add(this.houseGroup)

    this.buildingGroup = new THREE.Group()
    this.houseGroup.add(this.buildingGroup)
    this.seamGroup = new THREE.Group()
    this.houseGroup.add(this.seamGroup)

    const panelMat = new THREE.MeshStandardMaterial({ color: 0xb8ae9c, roughness: 0.92, metalness: 0.02 })
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x5d6670, roughness: 0.95 })
    const windowMat = new THREE.MeshStandardMaterial({ color: 0x1d2b3a, roughness: 0.25, metalness: 0.55 })
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x3a4450, roughness: 0.7 })

    // Корпус по реальному контуру OSM (62.8 × 13.6 м), плоская кровля серии 121ЛО
    const shape = new THREE.Shape()
    FOOTPRINT.forEach(([x, z], i) => (i === 0 ? shape.moveTo(x, z) : shape.lineTo(x, z)))
    shape.closePath()
    const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: F * H, bevelEnabled: false })
    bodyGeo.rotateX(-Math.PI / 2) // экструзия вверх по Y
    const body = new THREE.Mesh(bodyGeo, panelMat)
    body.position.y = 0
    body.castShadow = true
    body.receiveShadow = true
    this.buildingGroup.add(body)

    // Парапет по периметру (кольцевая форма: внешний контур + отверстие)
    const parapetGeo = new THREE.ExtrudeGeometry(makeRingShape(), { depth: 0.6, bevelEnabled: false })
    parapetGeo.rotateX(-Math.PI / 2)
    const parapetMesh = new THREE.Mesh(parapetGeo, roofMat)
    parapetMesh.position.y = F * H
    parapetMesh.castShadow = true
    this.buildingGroup.add(parapetMesh)

    // Окна (типовая сетка проёмов серии 121ЛО)
    const wl = windowLayout()
    for (let f = 0; f < F; f++) {
      const y = f * H + wl.sill + wl.winH / 2
      for (let s = 0; s < S; s++) {
        const sx = -TOTAL_W / 2 + s * W
        for (const frac of wl.perSectionA) addWindow(this.buildingGroup, windowMat, [sx + frac * W, y, D / 2 + 0.03], wl.winW, wl.winH, 0)
        for (const frac of wl.perSectionB) addWindow(this.buildingGroup, windowMat, [sx + frac * W, y, -(D / 2 + 0.03)], wl.winW, wl.winH, 0)
      }
      for (const side of [-1, 1]) {
        for (const frac of wl.perEnd) {
          const z = -D / 2 + frac * D
          addWindow(this.buildingGroup, windowMat, [side * (TOTAL_W / 2 + 0.03), y, z], wl.winW, wl.winH, Math.PI / 2)
        }
      }
    }

    // Входные двери подъездов (фасад A) + козырьки
    for (let s = 0; s < S; s++) {
      const cx = -TOTAL_W / 2 + (s + 0.5) * W
      const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 0.12), doorMat)
      door.position.set(cx, 1.3, D / 2 + 0.06)
      this.buildingGroup.add(door)
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 1.8), roofMat)
      canopy.position.set(cx, 3.1, D / 2 + 0.9)
      canopy.castShadow = true
      this.buildingGroup.add(canopy)
    }

    // Межсекционные деформационные швы (во всю высоту, фасады A/B)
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

    // Компас ориентации (север в мировых координатах)
    const compass = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), ROT), new THREE.Vector3(0, 0.1, 0), 18, 0x4ade80, 4, 2.4)
    this.scene.add(compass)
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
    // Камера в МИРОВЫх координатах; дом повёрнут на ROT, поэтому
    // «фасад A» — направление (sin(-ROT), 0, cos(-ROT)) от центра.
    const nx = Math.sin(-ROT)
    const nz = Math.cos(-ROT)
    const views = {
      front: [new THREE.Vector3(nx * D * 4.2, y, nz * D * 4.2), new THREE.Vector3(0, y, 0)],
      back: [new THREE.Vector3(-nx * D * 4.2, y, -nz * D * 4.2), new THREE.Vector3(0, y, 0)],
      left: [new THREE.Vector3(-nz * TOTAL_W * 0.95, y, nx * TOTAL_W * 0.95), new THREE.Vector3(0, y, 0)],
      right: [new THREE.Vector3(nz * TOTAL_W * 0.95, y, -nx * TOTAL_W * 0.95), new THREE.Vector3(0, y, 0)],
      top: [new THREE.Vector3(0.01, F * H * 6.0, 0.01), new THREE.Vector3(0, 0, 0)],
      iso: [new THREE.Vector3(TOTAL_W * 0.7, F * H * 1.5, D * 3.8), new THREE.Vector3(0, y, 0)],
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
