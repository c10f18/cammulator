import sceneData from '../data/scenes.json'
import type { SceneDefinition } from '../engine/types'

export const SCENES = sceneData as SceneDefinition[]

export function getScene(id: string): SceneDefinition {
  const scene = SCENES.find((s) => s.id === id)
  if (!scene) throw new Error(`장면 "${id}"를 찾을 수 없습니다.`)
  return scene
}
