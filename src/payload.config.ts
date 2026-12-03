import path from 'path'
import { buildFigmaConfig } from '@payloadcms/figma'
import { mcpPlugin } from '@payloadcms/plugin-mcp'
import { pt as adminLanguage } from '@payloadcms/translations/languages/pt'
import { fileURLToPath } from 'url'
import { Admins } from './collections/Admins'
import { Media } from './collections/Media'
import { Folders } from './collections/Folders'
import { Tags } from './collections/Tags'
import { Users } from './collections/Users'
import { Clients } from './collections/Clients'
import { Tickets } from './collections/Tickets'
import { Reviews } from './collections/Reviews'
import { TimePunches } from './collections/TimePunches'
import { PresenceLogs } from './collections/PresenceLogs'
import { Analysts } from './collections/Analysts'
import { Chiefs } from './collections/Chiefs'
import { Customers } from './collections/Customers'
import { PasswordResets } from './collections/PasswordResets'
import { TicketReports } from './collections/TicketReports'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildFigmaConfig({
  admin: {
    user: Admins.slug,
    constrainWidth: true,
    dashboard: {
      widgets: [],
      defaultLayout: [
        { widgetSlug: 'activity', width: 'full' },
        { widgetSlug: 'collections', width: 'full' },
      ],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  i18n: {
    fallbackLanguage: 'pt',
    supportedLanguages: { 'pt': adminLanguage },
  },
  collections: [Admins, Media, Folders, Tags, Users, Clients, Tickets, TicketReports, Reviews, TimePunches, PresenceLogs, Analysts, Chiefs, Customers, PasswordResets],
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  localization: {
    locales: [{ code: 'en', label: 'English' }],
    fallback: true,
    defaultLocale: 'en',
  },
  plugins: [mcpPlugin({})],
  figma: {},
})
