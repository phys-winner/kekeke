"""Import verified Android release records from an external JSON catalog."""
import json,re,sys,datetime
from pathlib import Path
from urllib.parse import urlparse
groups=json.loads(Path("docs/profiles.js").read_text(encoding="utf8").removeprefix("export default "))
groups.update(json.loads(Path("docs/oneplus.js").read_text(encoding="utf8").removeprefix("export default ")))
packages=set(sum(groups.values(),[]))
source={}
for filename in sys.argv[1:]:
    source.update(json.loads(Path(filename).read_text(encoding="utf-8-sig")))
out={}
for name,entry in sorted(source.items()):
    if name not in packages: continue
    date=entry["date"]
    url=entry["source"]
    assert re.fullmatch(r"[0-9]{4}(-[0-9]{2}(-[0-9]{2})?)?",date),entry
    datetime.date.fromisoformat(date+"-01"*(2-date.count("-")))
    assert urlparse(url).scheme=="https" and urlparse(url).hostname,entry
    out[name]=dict(date=date,source=url)
Path("docs/dates.js").write_text("export default "+json.dumps(out,indent=2)+"\n",encoding="utf8")
print(len(out),"dated packages of",len(packages))
