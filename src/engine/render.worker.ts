import { RenderPipeline } from './pipeline'
import { loadScene } from './sceneLoader'
import type { WorkerRequest, WorkerResponse } from './types'

// DOM 타입과 WebWorker 타입을 함께 넣으면 충돌하므로 필요한 부분만 선언한다.
interface WorkerScope {
  location: { origin: string }
  postMessage(message: unknown, transfer: Transferable[]): void
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null
}
const scope = self as unknown as WorkerScope
const pipeline = new RenderPipeline()
const baseUrl = new URL(import.meta.env.BASE_URL, scope.location.origin).href

function reply(message: WorkerResponse, transfer: Transferable[] = []) {
  scope.postMessage(message, transfer)
}

// 메시지를 순서대로 처리한다(장면 로드가 끝난 뒤 렌더링).
let queue: Promise<void> = Promise.resolve()

scope.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data
  queue = queue.then(() => handle(request))
}

async function handle(request: WorkerRequest) {
  try {
    if (request.type === 'loadScene') {
      if (pipeline.sceneId !== request.scene.id) {
        const scene = await loadScene(request.scene, request.width, request.height, baseUrl)
        pipeline.setScene(scene)
      }
      reply({ type: 'sceneLoaded', sceneId: request.scene.id })
      return
    }
    const { pixels, width, height, timings } = pipeline.render(request.params)
    reply(
      {
        type: 'rendered',
        requestId: request.requestId,
        slot: request.slot,
        width,
        height,
        pixels,
        timings,
      },
      [pixels.buffer],
    )
  } catch (error) {
    reply({
      type: 'error',
      requestId: request.type === 'render' ? request.requestId : undefined,
      slot: request.type === 'render' ? request.slot : undefined,
      message: error instanceof Error ? error.message : String(error),
    })
  }
}
