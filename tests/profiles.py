"""Rebuild static lists from extracted stock files. Run from repository root."""
import base64, hashlib, json, re, sys, zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

root=Path(sys.argv[1])
powerkeeper=root/"system_ext/app/PowerKeeper/PowerKeeper.apk"
with zipfile.ZipFile(powerkeeper) as apk:
    def config(path):
        data=base64.b64decode(apk.read("assets/"+path))
        print(path,hashlib.sha256(data).hexdigest())
        return json.loads(data)
    thermal=config("overlay/rodin_intl/local.config")["thermal_group"]
    fps=config("smartfps/rodin_intl/fps_local.config")["fps_smart_group"]

def xml(path):
    data=(root/path).read_bytes()
    print(path,hashlib.sha256(data).hexdigest())
    return ET.fromstring(data)

def names(values):
    result=[]
    for item in values:
        if re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z][a-zA-Z0-9_]*)+",item):
            if item not in result:result.append(item)
        else: print("Skipped",repr(item))
    return sorted(result,key=str.lower)

groups={k:names(v.split(",")) for k,v in thermal.items()}
print("Thermal",len(set(sum(groups.values(),[]))))
groups["power_app_cfg"]=names(p.get("name") for p in xml("vendor/etc/power_app_cfg.xml").findall("Package"))
touch=root/"odm/etc/touch/gameturbotool-control.json"
print(touch,hashlib.sha256(touch.read_bytes()).hexdigest())
groups["SUPER CORE"]=names(json.loads(touch.read_bytes())["SUPER CORE"]["APP"])
groups["list60_game"]=names(fps["list60_game"].split(","))
groups["list60"]=names(fps["list60"].split(","))
display=xml("product/etc/displayconfig/game_app_category_list_backup.xml")
for category in display.find("game_app_category_list"):
    groups[category.tag]=names(i.text for i in category)
audio=xml("product/etc/audio_thread_sched.xml")
groups["packageForNativeThread"]=names(i.get("name") for i in audio.find("packageForNativeThread"))
print({k:len(v) for k,v in groups.items()})
print("Total",len(set(sum(groups.values(),[]))))
Path("docs/profiles.js").write_text("export default "+json.dumps(groups,indent=2)+"\n",encoding="utf8")
