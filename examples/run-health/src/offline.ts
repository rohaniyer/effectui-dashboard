import { localReadings } from "./feed.js"
import { mountPreview } from "./preview.js"

mountPreview(localReadings())
