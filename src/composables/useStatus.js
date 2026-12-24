import { ref } from 'vue';

/** A short on-page message. A new message always gets its full time on screen. */
export function useStatus() {
  const statusMessage = ref('');
  const statusType = ref('');
  let timer = null;

  /** Pass a duration of 0 to keep the message until the next one. */
  const setStatus = (message, type, duration = 4000) => {
    clearTimeout(timer);
    statusMessage.value = message;
    statusType.value = type;
    if (duration) timer = setTimeout(() => { statusMessage.value = ''; statusType.value = ''; }, duration);
  };

  return { statusMessage, statusType, setStatus };
}
