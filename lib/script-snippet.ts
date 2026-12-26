export const clientUrl = 'https://www.voidon.top/sdk/v1.lua'

export function snippet(project: string) {
  if (!/^vh_[0-9a-f]{32}$/.test(project)) return ''
  return 'local vhStop=function()end;pcall(function()vhStop=loadstring(game:HttpGet("' + clientUrl + '"))("' + project + '")end)'
}
