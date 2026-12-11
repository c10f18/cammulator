/**
 * 메인 스레드 렌더 클라이언트.
 * 슬롯(After/Before)마다 처리 중인 요청이 있으면 마지막 요청만 보관했다가 응답이 오면 보낸다.
 * 슬라이더를 연속으로 움직여도 요청이 쌓이지 않는다.
 */
import type {
  RenderParams,
  RenderSlot,
  RenderTimings,
  SceneDefinition,
  WorkerRequest,
  WorkerResponse,
} from './types'

export const RENDER_WIDTH = 960
export const RENDER_HEIGHT = 640

export interface RenderedFrame {
  slot: RenderSlot
  params: RenderParams
  image: ImageData
  timings: RenderTimings
}

type Listener = (frame: RenderedFrame) => void
type ErrorListener = (message: string) => void

interface SlotState {
  inFlight: { requestId: number; params: RenderParams } | null
  pending: RenderParams | null
}

class RenderClient {
  private worker: Worker
  private loadedSceneId: string | null = null
  private nextRequestId = 1
  private slots: Record<RenderSlot, SlotState> = {
    after: { inFlight: null, pending: null },
    before: { inFlight: null, pending: null },
  }
  private listeners: Record<RenderSlot, Set<Listener>> = { after: new Set(), before: new Set() }
  private errorListeners = new Set<ErrorListener>()

  constructor() {
    this.worker = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' })
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => this.onMessage(event.data)
  }

  subscribe(slot: RenderSlot, listener: Listener): () => void {
    this.listeners[slot].add(listener)
    return () => this.listeners[slot].delete(listener)
  }

  onError(listener: ErrorListener): () => void {
    this.errorListeners.add(listener)
    return () => this.errorListeners.delete(listener)
  }

  request(slot: RenderSlot, scene: SceneDefinition, params: RenderParams): void {
    if (this.loadedSceneId !== scene.id) {
      this.post({ type: 'loadScene', scene, width: RENDER_WIDTH, height: RENDER_HEIGHT })
      this.loadedSceneId = scene.id
    }
    const state = this.slots[slot]
    if (state.inFlight) {
      state.pending = params
      return
    }
    this.send(slot, params)
  }

  private send(slot: RenderSlot, params: RenderParams) {
    const requestId = this.nextRequestId++
    this.slots[slot].inFlight = { requestId, params }
    this.post({ type: 'render', requestId, slot, params })
  }

  private post(message: WorkerRequest) {
    this.worker.postMessage(message)
  }

  private onMessage(message: WorkerResponse) {
    if (message.type === 'sceneLoaded') return
    const slot = message.slot
    if (!slot) {
      this.errorListeners.forEach((l) => l(message.type === 'error' ? message.message : ''))
      return
    }
    const state = this.slots[slot]
    const finished = state.inFlight
    state.inFlight = null
    if (state.pending) {
      const next = state.pending
      state.pending = null
      this.send(slot, next)
    }
    if (message.type === 'error') {
      // 장면을 바꾸는 사이 이전 장면 요청이 실패하는 것은 정상이다.
      if (finished && finished.params.sceneId === this.loadedSceneId) {
        this.errorListeners.forEach((l) => l(message.message))
      }
      return
    }
    if (!finished || finished.requestId !== message.requestId) return
    const image = new ImageData(message.pixels, message.width, message.height)
    const frame: RenderedFrame = { slot, params: finished.params, image, timings: message.timings }
    this.listeners[slot].forEach((l) => l(frame))
  }
}

let client: RenderClient | null = null

export function getRenderClient(): RenderClient {
  client ??= new RenderClient()
  return client
}
