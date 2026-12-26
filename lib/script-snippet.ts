// Generate a self-contained, auditable snippet. No secrets or remote code fetches.
export function snippet(project: string, compact = true) {
  if (!/^vh_[0-9a-f]{32}$/.test(project)) return ''
  const header = 'local vhProject, vhStop = "' + project + '", function() end'
  const client = `pcall(function()
  if _G.VoidHubAnalyticsOptOut then return end
  local http = game:GetService("HttpService")
  local run = http:GenerateGUID(false)
  local stopped, started, seq = false, false, 0
  local function send(kind)
    local data = http:JSONEncode({project=vhProject, run=run, kind=kind, seq=seq, game=tostring(game.GameId)})
    local options = {Url="https://www.voidon.top/api/v1/events", Method="POST", Headers={["Content-Type"]="application/json"}, Body=data}
    local ok, res = pcall(function()
      if type(request) == "function" then return request(options) end
      return http:RequestAsync(options)
    end)
    return ok and res and res.StatusCode
  end
  vhStop = function()
    if stopped then return end
    stopped = true
    if started then seq = seq + 1 task.spawn(send, "end") end
  end
  task.defer(function()
    local status = send("start")
    if status ~= 204 and status ~= 208 then return end
    started = true
    if stopped then seq = seq + 1 send("end") return end
    while not stopped do
      task.wait(300)
      if stopped then return end
      seq = seq + 1
      status = send("beat")
      if status == 403 or status == 410 then return end
    end
  end)
end)`
  return header + '\n' + (compact ? client.replace(/\n\s*/g, ' ') : client)
}
