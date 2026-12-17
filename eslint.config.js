import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { globalIgnores } from 'eslint/config'

// .266 (dueño, 17/12/2026: «las agencias no deben poder ver ningún dato de otra agencia con la que nosotros trabajemos… ningún
// tipo de nombre»): el código del panel lo descarga cualquier navegador, también el de una agencia. Ningún texto del panel
// (comillas, plantillas `…` ni texto entre etiquetas JSX) puede nombrar a una agencia de verdad: se usan ejemplos neutros
// («la agencia»). Los comentarios no cuentan: no llegan al archivo que baja el navegador.
const AGENCY_NAMES = '/\\b(pyp|dalgo|rapi2)\\b/i'
const AGENCY_NAMES_MESSAGE =
  'Este texto nombra a una agencia de verdad (PYP, Dalgo o Rapi2). El panel lo descarga cualquier navegador, también el de una agencia: usa un ejemplo neutro («la agencia»).'

export default tseslint.config([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: `Literal[value=${AGENCY_NAMES}]`, message: AGENCY_NAMES_MESSAGE },
        { selector: `TemplateElement[value.raw=${AGENCY_NAMES}]`, message: AGENCY_NAMES_MESSAGE },
        { selector: `JSXText[value=${AGENCY_NAMES}]`, message: AGENCY_NAMES_MESSAGE },
      ],
    },
  },
])
