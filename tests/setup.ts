import { afterEach, beforeEach, mock, spyOn } from "bun:test"
import { GlobalRegistrator } from "very-happy-dom"

GlobalRegistrator.register()

beforeEach(() => {
  spyOn(console, "error").mockImplementation(() => {})
})

beforeEach(() => {
  spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null)
})

afterEach(() => {
  mock.restore()
})
