// Toast 消息提示 - 全局可用的组合式函数
import { reactive, readonly } from "vue";

const toastStore = reactive({
  toasts: []
});

let toastId = 0;

function addToast({ message, type = "info", duration = 3000 }) {
  const id = ++toastId;
  const toast = {
    id,
    message,
    type,
    duration
  };
  toastStore.toasts.push(toast);
  return id;
}

function removeToast(id) {
  const index = toastStore.toasts.findIndex((t) => t.id === id);
  if (index > -1) {
    toastStore.toasts.splice(index, 1);
  }
}

export function useToast() {
  function success(message, duration = 3000) {
    return addToast({ message, type: "success", duration });
  }

  function error(message, duration = 4000) {
    return addToast({ message, type: "error", duration });
  }

  function danger(message, duration = 4000) {
    return addToast({ message, type: "danger", duration });
  }

  function warning(message, duration = 3500) {
    return addToast({ message, type: "warning", duration });
  }

  function info(message, duration = 3000) {
    return addToast({ message, type: "info", duration });
  }

  return {
    toasts: readonly(toastStore.toasts),
    addToast,
    removeToast,
    success,
    error,
    danger,
    warning,
    info
  };
}

// 提供给非Vue组件使用（如store）
export const toast = {
  success: (msg, dur) => addToast({ message: msg, type: "success", duration: dur }),
  error: (msg, dur) => addToast({ message: msg, type: "error", duration: dur }),
  danger: (msg, dur) => addToast({ message: msg, type: "danger", duration: dur }),
  warning: (msg, dur) => addToast({ message: msg, type: "warning", duration: dur }),
  info: (msg, dur) => addToast({ message: msg, type: "info", duration: dur })
};
