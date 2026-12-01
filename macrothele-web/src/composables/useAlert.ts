import { ref } from 'vue'

export type AlertType = 'error' | 'success' | 'info' | 'warning'

const show = ref(false)
const message = ref('')
const color = ref<AlertType>('error')

export const useAlert = () => {
  const showAlert = (msg: string, type: AlertType = 'error') => {
    message.value = msg
    color.value = type
    show.value = true
  }

  const hideAlert = () => {
    show.value = false
  }

  return {
    show,
    message,
    color,
    showAlert,
    hideAlert
  }
}
