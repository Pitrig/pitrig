import { app, crashReporter } from 'electron'

import { applyApplicationMenu } from './app-menu'
import { applyBranding, PRODUCT_APP_NAME } from './branding'

applyBranding(__PITRIG_APP_NAME__)
applyApplicationMenu()
crashReporter.start({ uploadToServer: false })

if (__PITRIG_APP_NAME__ === PRODUCT_APP_NAME && !app.requestSingleInstanceLock()) {
  app.exit(0)
}
