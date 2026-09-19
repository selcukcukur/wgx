import { afterEach, beforeEach, mock, spyOn } from "bun:test"

beforeEach(() => {
  spyOn(console, "error").mockImplementation(() => {})
})

beforeEach(() => {
  spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null)
})

afterEach(() => {
  mock.restore()
})
