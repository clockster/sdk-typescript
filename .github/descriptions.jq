# The descriptions and summaries a change rewrote, read from `oasdiff diff --format json`, whose
# changelog leaves them out. A schema's text changes wherever the schema is used: each text is
# named once, by its schema when it has one.

def sentences: [splits("(?<=[.!?])\\s+") | gsub("\\s+"; " ") | ltrimstr(" ") | rtrimstr(" ") | select(length > 0)];

def properties:
  . as $path
  | [range(2; length) | select($path[. - 2] == "properties" and $path[. - 1] == "modified") | $path[.]]
  | join(".");

def name:
  if .[0] == "components" then [.[3], (.[4:] | properties)] | map(select(. != "")) | join(".")
  elif .[0] == "paths" then
    "\(.[5]) \(.[2])"
    + (if .[6] == "parameters" then " \(.[9])" else "" end)
    + (.[6:] | properties | if . == "" then "" else " \(.)" end)
  else .[0]
  end;

[paths(objects and has("from") and has("to")) | select(.[-1] == "description" or .[-1] == "summary")] as $paths
| [$paths[] as $path | {name: ($path | name), field: $path[-1], schema: ($path[0] == "components"), depth: ($path | length)} + getpath($path)]
| sort_by([(.schema | not), .depth])
| reduce .[] as $change ({}; if has($change.to // "") then . else .[$change.to // ""] = $change end)
| .[]
| ((.to // "" | sentences) - (.from // "" | sentences)) as $added
| "- The \(.field) of `\(.name)` "
  + if $added == [] then "was reworded." else "now says: \($added | join(" "))" end
