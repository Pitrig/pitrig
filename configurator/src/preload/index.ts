import { contextBridge, ipcRenderer } from 'electron'

import { UI_LANGUAGE_CATALOG_CHANNEL, UI_TEXT_GLOBAL } from '../shared/ui-language'
import { productApi } from './api'

contextBridge.exposeInMainWorld('pitrig', productApi)
contextBridge.exposeInMainWorld(UI_TEXT_GLOBAL, ipcRenderer.sendSync(UI_LANGUAGE_CATALOG_CHANNEL))
