import { ref } from 'vue';
export const navigationError=ref('');
export function reportNavigationError(error:unknown){
  navigationError.value=error instanceof Error?error.message:'页面加载失败';
}
