export async function readApiResponse(response, fallback = '请求失败') {
  const invalid = new Error(`未收到完整的服务器响应（HTTP ${response.status}）。请刷新页面核对状态后再试。`)
  let data
  try {
    data = await response.json()
  } catch {
    throw invalid
  }
  if (!data || typeof data !== 'object') throw invalid
  if (!response.ok) {
    throw Object.assign(new Error(response.status >= 500 ? invalid.message : data.error || fallback), {status:response.status})
  }
  return data
}
