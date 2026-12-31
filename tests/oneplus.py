"""Rebuild the OnePlus lists from extracted stock partitions and compare them with HyperOS.
Run from repository root: python -I -X utf8 tests/oneplus.py PATH_TO_EXTRACTED_ROOT"""
import hashlib, io, json, re, sys, zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

root=Path(sys.argv[1])
ident=re.compile(r"[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z][a-zA-Z0-9_]*)+")
files={}
lists={}

def read(path,*inner):
    data=(root/path).read_bytes()
    for name in inner:
        with zipfile.ZipFile(io.BytesIO(data)) as archive: data=archive.read(name)
        path+="!"+name
    files[path]=hashlib.sha256(data).hexdigest()
    return path,data

def add(key,path,where,values):
    result=[]
    for item in values:
        item=(item or "").strip()
        if not ident.fullmatch(item): print("Skipped",key,repr(item))
        elif item not in result: result.append(item)
    lists[key]={"file":path,"where":where,"packages":sorted(result,key=str.lower)}

# Thermal policy: every <specific> child is named after its packages, joined with "-".
path,data=read("odm/etc/temperature_profile/sys_thermal_control_config.xml")
policy=next(ET.fromstring(data).iter("thermalPolicyConfigItem"))
def limit(rows,key):
    for row in rows:
        if row.get(key,"-1")!="-1": return [int(row.get("tempGear")),int(row.get(key))]
default=policy.find("globalPolicy")[0]
thermal={"default":{"cpu":limit(default,"cpu"),"gpu":limit(default,"gpu")},"specific":[]}
bench=re.compile(r"benchmark|ABenchMark|geekbench|dmandroid|gfxbench",re.I)
groups={"thermal_benchmarks":[],"thermal_late":[],"thermal_no_cpu":[],"thermal_other":[]}
for entry in policy.find("specific"):
    packages=entry.tag.split("-")
    cpu=limit(entry,"cpu")
    thermal["specific"].append({"packages":packages,"cpu":cpu,"gpu":limit(entry,"gpu"),"rows":[dict(row.attrib) for row in entry]} if bench.search(entry.tag) else {"packages":packages,"cpu":cpu,"gpu":limit(entry,"gpu")})
    key="thermal_benchmarks" if bench.search(entry.tag) else "thermal_no_cpu" if cpu is None else "thermal_late" if cpu[0]>=12 else "thermal_other"
    groups[key]+=packages
for key,values in groups.items(): add(key,path,"thermalPolicyConfigItem/specific",values)

# Benchmark plugin of the battery service. Strings are sorted in dex, so only the union is taken here.
path,data=read("system_ext/app/Battery/Battery.apk","assets/oms/battery_secret_plugin-master.zip","classes.dex")
add("battery_secret_plugin",path,"string constants, both lists",
    [s.decode() for s in re.findall(rb"(?:com|org)\.[\w.]+",data)
     if re.search(rb"antutu|futuremark|geekbench|ludashi|androbench|glbenchmark|org\.benchmark",s)])

path,data=read("my_product/etc/refresh_rate_config.xml")
rates=ET.fromstring(data)
def rate(prefix,override=None):
    return [i.get("package") for i in rates.findall("item") if not i.get("activity") and
            i.get("rateId").startswith(prefix) and (override is None or (i.get("disableViewOverride")=="true")==override)]
add("refresh_rate_7",path,'item rateId="7-…"',rate("7-"))
add("refresh_rate_4",path,'item rateId="4-…"',rate("4-"))
add("refresh_rate_3_locked",path,'item rateId="3-…" disableViewOverride="true"',rate("3-",True))
add("refresh_rate_3",path,'item rateId="3-…"',rate("3-",False))
add("refresh_rate_2",path,'item rateId="2-…"',rate("2-"))
add("extremeHighRate",path,"extremeHighRate",[i.get("package") for i in rates.findall("extremeHighRate")])

path,data=read("my_product/etc/oplus_vrr_config.json")
vrr=json.loads(data)
add("vrr_game_list",path,"game_list[].pkg_name",[p for part in vrr for g in part.get("game_list",[]) for p in g["pkg_name"]])
add("vrr_blacklist",path,"blacklist",[p for part in vrr for p in part.get("blacklist",[])])

path,data=read("my_stock/priv-app/OplusGames/OplusGames.apk","assets/sys_gamespace_applist_whitelist_assets.xml")
space=ET.fromstring(data)
for tag in ["default_open","touch_response_supported_game","frame_insert_increase_fps_mode_supported_game",
            "frame_insert_supported_game","osync_supported_game",
            "osync_supported_game_3.0","gpu_vrs_supported_game"]:
    add("games_"+tag,path,tag,[i.get("name") or i.text for i in space.iter(tag) if i.get("name") or (i.text or "").strip()])

path,data=read("my_stock/app/COSA/COSA.apk","assets/sys_gamespace_config.json")
cosa=json.loads(data)
for key in ["defaultGameList","defaultLightningStartGameList","supportCoolex","gameBlackList"]: add("cosa_"+key,path,key,cosa[key])

path,data=read("my_product/etc/extension/sys_game_manager_config.json")
quality=json.loads(data)["feature"]["frameQuality"]
for key in ["frameQualityConfigMap","highRefreshRate","memcRefreshRate"]:
    add("manager_"+key,path,"feature/frameQuality/"+key,[k for k in quality[key] if ident.fullmatch(k)])

path,data=read("my_product/etc/extension/sys_graphic_enhancement_config.json")
colorx=json.loads(data)["feature"]["colorx"]
for key in ["ofrc_1_0_white_list","ofrc_2_0_white_list","edr3_white_list","edr3_white_list_v2"]:
    add("colorx_"+key,path,"feature/colorx/"+key,[i if isinstance(i,str) else i.get("pkg") for i in colorx[key]])

path,data=read("system/system/etc/gpp_app_list")
add("gpp_app_list",path,"lines",[l for l in data.decode().splitlines() if l.strip() and l[0]!="#"])
path,data=read("vendor/etc/mpam/config.json")
add("mpam_topApps",path,"topApps[].packageName",[a["packageName"] for a in json.loads(data)["topApps"]])

shown={
    "bench":["thermal_benchmarks"],
    "thermal_control":["thermal_late"],
    "Game Space":["games_default_open"],
    "Refresh Rate":["refresh_rate_7","refresh_rate_4","refresh_rate_3_locked"],
    "ColorX":["colorx_ofrc_1_0_white_list","colorx_ofrc_2_0_white_list","colorx_edr3_white_list","colorx_edr3_white_list_v2"],
}
# Code 2 pins an app to 60 Hz, so these IDs are useless for a port.
capped=set(lists["refresh_rate_2"]["packages"])
out={k:sorted(set(sum((lists[i]["packages"] for i in v),[]))-capped,key=str.lower) for k,v in shown.items()}
hyper=json.loads(Path("docs/profiles.js").read_text(encoding="utf8").removeprefix("export default "))
shared=set(sum((hyper[k] for k in ["game","game2","pubg","yuanshen","evaluation","arvr"]),[]))
Path("docs/oneplus.js").write_text("export default "+json.dumps({**out,"60 Hz":sorted(capped&shared,key=str.lower)},indent=2,ensure_ascii=False)+"\n",encoding="utf8",newline="\n")
Path("oneplus-lists.json").write_text(json.dumps({"files":files,"thermal":thermal,"lists":lists},indent=1,ensure_ascii=False)+"\n",encoding="utf8",newline="\n")

def compare(title,a,b):
    a,b=set(a),set(b)
    print(f"{title}: HyperOS {len(a)}, OnePlus {len(b)}, common {len(a&b)}, only HyperOS {len(a-b)}, only OnePlus {len(b-a)}")
    return a,b
union=lambda d,keys:sum((d[k] for k in keys),[])
everything=sum((v["packages"] for v in lists.values()),[])
print({k:len(v["packages"]) for k,v in lists.items()})
print("Shown",{k:len(v) for k,v in out.items()},"unique",len(set(sum(out.values(),[]))))
a,b=compare("Benchmarks",union(hyper,["evaluation","arvr"]),lists["thermal_benchmarks"]["packages"]+lists["battery_secret_plugin"]["packages"])
print(" common",sorted(a&b));print(" only OnePlus",sorted(b-a));print(" only HyperOS",sorted(a-b))
games=union(hyper,["game","game2","pubg","yuanshen"])
a,b=compare("Thermal games",games,out["thermal_control"]);print(" common",sorted(a&b))
a,b=compare("Thermal, all specific",sum((v for k,v in hyper.items() if k in ["game","game2","pubg","yuanshen","evaluation","arvr","class0","camera","navigation","video","demo","huanji"]),[]),sum((e["packages"] for e in thermal["specific"]),[]))
compare("All lists",sum(hyper.values(),[]),everything)
compare("Shown on the site",sum((v for k,v in hyper.items() if k not in ["class0","camera","navigation","video","demo","huanji","list60","list60_game"]),[]),sum(out.values(),[]))
print("com.antutu.ABenchMark:",[k for k,v in lists.items() if "com.antutu.ABenchMark" in v["packages"]],"| HyperOS",[k for k,v in hyper.items() if "com.antutu.ABenchMark" in v])
