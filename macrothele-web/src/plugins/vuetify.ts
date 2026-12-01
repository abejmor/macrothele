import 'vuetify/styles'
import '@mdi/font/css/materialdesignicons.css'
import { createVuetify, type ThemeDefinition } from 'vuetify'

const macrotheleDark: ThemeDefinition = {
  dark:   true,
  colors: {
    background: '#0D1117',
    surface:    '#161B22',
    primary:    '#58A6FF',
    secondary:  '#1F6FEB',
    error:      '#F85149',
    warning:    '#D29922',
    info:       '#58A6FF',
    success:    '#3FB950'
  }
}

const macrotheleLight: ThemeDefinition = {
  dark:   false,
  colors: {
    background: '#F8F9FA',
    surface:    '#FFFFFF',
    primary:    '#1565C0',
    secondary:  '#0D47A1',
    error:      '#C62828',
    warning:    '#E65100',
    info:       '#1565C0',
    success:    '#2E7D32'
  }
}

export default createVuetify({
  theme: {
    defaultTheme: 'macrotheleDark',
    themes:       {
      macrotheleDark,
      macrotheleLight
    }
  },
  icons: {
    defaultSet: 'mdi'
  }
})
