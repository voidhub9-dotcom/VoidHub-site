-- Roblox ModuleScript named VoidMetrics in ServerScriptService.
-- Store the ingestion token as VOID_METRICS in Creator Hub. Never put it in code.
local Http = game:GetService("HttpService")
local Players = game:GetService("Players")
local server = Http:GenerateGUID(false)
local starts, seq = 0, 0
local running = false

local function report(closing)
    seq = seq + 1
    local body = Http:JSONEncode({
        game = tostring(game.GameId),
        server = server,
        seq = seq,
        players = closing and 0 or #Players:GetPlayers(),
        starts = starts,
    })
    local ok, response = pcall(function()
        return Http:RequestAsync({
            Method = "POST",
            Url = "https://www.voidon.top/api/v1/heartbeat",
            Headers = {
                ["Content-Type"] = "application/json",
                Authorization = Http:GetSecret("VOID_METRICS"):AddPrefix("Bearer "),
            },
            Body = body,
        })
    end)
    if not ok or not response.Success then
        warn("VoidMetrics heartbeat failed. Check HTTP permissions and VOID_METRICS.")
    end
end

return function()
    starts = starts + 1
    if running then return end
    running = true
    game:BindToClose(function() report(true) end)
    task.defer(function()
        while true do
            report(false)
            task.wait(40)
        end
    end)
end
