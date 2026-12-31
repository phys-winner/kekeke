"""Run from repository root with Python, Playwright Chromium and Android SDK."""
import http.server, os, re, subprocess, sys, tempfile, threading, zipfile, json
import filecmp, gzip
from pathlib import Path
from playwright.sync_api import sync_playwright

sdk = Path(os.environ["ANDROID_HOME"])
bt = sdk/"build-tools"/os.getenv("KEKEKE_BT","37.0.0")

def run(tool,*args):
    return subprocess.check_output([str(bt/tool),*map(str,args)],encoding="utf-8",errors="replace")

class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    def log_message(self,*args): pass
    def translate_path(self,path):
        if not path.startswith("/project/"): return str(Path("absent"))
        return super().translate_path("/docs/"+path[9:])

STAR="⭐ "
def check_default(page):
    assert page.input_value("#category")=="bench"
    assert page.input_value("#profile")==page.input_value("#target")=="com.antutu.ABenchMark"
    assert page.locator("#profile option:checked").inner_text()==STAR+"AnTuTu Benchmark"
    assert not page.is_editable("#target") and page.is_hidden("#remembered")
    assert page.is_visible("#heat")

def verify(src,dest,name):
    print(src.name,bt.name,flush=True)
    run("zipalign.exe","-c","-P","16","4",dest)
    print("zipalign exit 0",flush=True)
    default=run("apksigner.bat","verify","--verbose","--print-certs",dest)
    print("apksigner default exit 0",default.split("Number of signers")[0],flush=True)
    report=run("apksigner.bat","verify","--verbose","--print-certs","--min-sdk-version","24",dest)
    print("apksigner API 24+ exit 0",report.split("Number of signers")[0],flush=True)
    assert "Verified using v3 scheme (APK Signature Scheme v3): true" in report,report
    legacy=run("apksigner.bat","verify","--verbose","--min-sdk-version","24","--max-sdk-version","27",dest)
    assert "Verified using v2 scheme (APK Signature Scheme v2): true" in legacy
    assert "Verified using v2 scheme (APK Signature Scheme v2): true" in report
    modern=run("apksigner.bat","verify","--verbose","--min-sdk-version","28",dest)
    assert "Verified using v3 scheme (APK Signature Scheme v3): true" in modern
    print("API 24-27 exit 0 v2 true, API 28+ exit 0 v3 true",flush=True)
    def tree(file): return run("aapt.exe","dump","xmltree",file,"AndroidManifest.xml")
    text=tree(dest)
    assert f'package="{name}"' in text
    if src.name=="fixture.apk":
        assert text.count('="org.before.port.MainActivity"')==3, text
        assert text.count('="org.before.port.Parent"')==3
        for value in ["org.other.Absolute","org.before.port.Alias","org.before.port.AliasTwo",".MainActivity","MainActivity","org.before.port"]:
            assert f'="{value}"' in text
    else:
        original=re.search('package="([^"]+)"',tree(src))[1]
        expected=tree(src).replace(f'package="{original}" (Raw: "{original}")',f'package="{name}" (Raw: "{name}")')
        if original=="org.sims2.port":
            for activity in ["Game","Sims2PackOpen","Castaway","PetStories","PetStoriesNative","LifeStories","LifeStoriesNative"]:
                expected=expected.replace(f'".{activity}Activity"',f'"org.sims2.port.{activity}Activity"')
        assert expected==text
    with zipfile.ZipFile(src) as old,zipfile.ZipFile(dest) as new:
        for path in old.namelist():
            if path=="AndroidManifest.xml" or re.fullmatch(r"META-INF/(MANIFEST.MF|[^/]+\.(SF|RSA|DSA|EC)|SIG-[^/]+)|stamp-cert-sha256",path,re.I): continue
            with old.open(path) as a,new.open(path) as b:
                while True:
                    data=a.read(1048576)
                    assert data==b.read(1048576),path
                    if not data:break
    print(src.name,name,'v2 + v3, alignment, manifest, payload OK',flush=True)
    return re.search("certificate SHA-256 digest: (.*)",report)[1]

with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    fixture=Path(tmp)/"fixture.apk"
    run("aapt2.exe","link","-I",sdk/"platforms/android-36/android.jar","--manifest","tests/AndroidManifest.xml","-o",fixture)
    def variant(name,package):
        source=Path(tmp)/"AndroidManifest.xml"
        source.write_text(Path("tests/AndroidManifest.xml").read_text().replace("org.before.port",package))
        dest=Path(tmp)/name
        run("aapt2.exe","link","-I",sdk/"platforms/android-36/android.jar","--manifest",source,
            "--version-code","2","-o",dest)
        return str(dest)
    updated=variant("new.apk","org.before.port")
    same=variant("same.apk","com.antutu.ABenchMark")
    other=variant("other.apk","org.second.port")
    with zipfile.ZipFile(fixture) as z:
        manifest=z.read("AndroidManifest.xml")
    corrupt=Path(tmp)/"crc.apk"
    with zipfile.ZipFile(corrupt,"w") as z:
        z.writestr("AndroidManifest.xml",manifest)
    corrupt.write_bytes(corrupt.read_bytes().replace(manifest,manifest[:-1]+bytes([manifest[-1]^1])))
    if os.getenv("KEKEKE_LARGE"):
        with zipfile.ZipFile(fixture,"a") as z:
            with z.open("assets/test","w") as data:
                for _ in range(400):data.write(bytes(1048576))
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch()
    keys=[]
    for i,src in enumerate([fixture,fixture,*map(Path,sys.argv[1:])]):
        mobile=i%2==1
        page=browser.new_page(locale="ru-RU",color_scheme="light",viewport={"width":390 if mobile else 1440,"height":844 if mobile else 960},is_mobile=mobile,has_touch=mobile)
        requests=[]
        page.on("request",lambda req:requests.append(req.url))
        page.on("requestfailed",lambda req:print(req.url,req.failure))
        page.on("pageerror",lambda e:print(e))
        page.goto(f"http://127.0.0.1:{server.server_port}/project/")
        page.wait_for_selector("#drop:enabled")
        assert page.is_hidden("#options") and page.is_hidden("#build")
        root=f"http://127.0.0.1:{server.server_port}/project/"
        initial={u.removeprefix(root) for u in requests}
        assert "lang/ru.js" in initial and not initial-{"","art.svg","pad.svg","style.css","app.js","translations.js","lang/ru.js"},initial
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        light=page.evaluate("getComputedStyle(document.body).backgroundColor")
        page.emulate_media(color_scheme="dark")
        dark=page.evaluate("getComputedStyle(document.body).backgroundColor")
        assert dark!=light and page.evaluate("getComputedStyle(document.documentElement).colorScheme==='dark'")
        page.emulate_media(color_scheme="light")
        assert page.evaluate("getComputedStyle(document.body).backgroundColor")==light
        if mobile:page.emulate_media(color_scheme="dark")
        assert page.title().startswith("kekeke") and page.inner_text("header strong")=="kekeke"
        assert page.locator('a[href="https://github.com/phys-winner/kekeke"]').count()==1
        assert page.is_hidden(".filters") and page.is_checked("#hyper") and page.is_checked("#oxygen")
        assert not page.locator('a[href$="LICENSE"]').count()
        assert not page.locator("header a").count() and page.locator("aside a").count()==2
        github=page.locator("aside > a:last-child")
        assert github.is_visible() and github.inner_text()=="Исходный код"
        assert github.get_attribute("href")=="https://github.com/phys-winner/kekeke"
        assert github.get_attribute("target")=="_blank" and github.get_attribute("rel")=="noopener noreferrer"
        link=page.locator('a[href="https://github.com/stars/phys-winner/lists/pc-to-android-ports"]')
        assert link.count()==1 and link.is_visible() and link.inner_text()=="порты игр от phys-winner"
        assert link.get_attribute("target")=="_blank" and link.get_attribute("rel")=="noopener noreferrer"
        assert page.inner_text("aside")=="Поддерживаются только порты игр от phys-winner. Другие APK — без гарантий. Эффект профиля зависит от прошивки. Исходный код"
        if i<2:page.screenshot(path=str(Path(tempfile.gettempdir())/f"kekeke-{i}.png"),full_page=True)
        if i==1:
            codes=json.loads(Path("docs/translations.js").read_text(encoding="utf8")[15:])
            locales={code:json.loads(Path("docs/lang",code+".js").read_text(encoding="utf8")[15:]) for code in codes}
            assert len(locales)==76
            # Reserve 2.5 kB for response headers and a possible second favicon request.
            def packed(path):
                return len(gzip.compress(path.read_bytes(),compresslevel=6))
            shared=sum(packed(Path("docs",name or "index.html")) for name in initial if not name.startswith("lang/"))
            largest=max(packed(Path("docs/lang",code+".js")) for code in codes)
            assert shared+largest<=11500,(shared,largest)
            for loc,translation in locales.items():
                assert translation.keys()==locales["en"].keys() and all(v.strip() for v in translation.values())
                page.select_option("#lang",loc)
                page.wait_for_selector(f"html[lang='{loc}']")
                assert github.inner_text()==translation["sourceCode"]
                assert page.get_attribute("html","lang")==loc and 'phys-winner' in link.inner_text()
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),loc
            page.select_option("#lang","ar")
            page.reload()
            page.wait_for_selector("#drop:enabled")
            assert page.get_attribute("html","dir")=="rtl"
        requests.clear()
        if i<2:
            page.set_input_files("#file",str(corrupt))
            page.get_by_text("CRC-32",exact=False).wait_for()
            assert page.is_hidden("#options") and page.is_hidden("#build")
            page.set_input_files("#file",{"name":"not.apk","mimeType":"application/octet-stream","buffer":b"invalid"})
            page.locator("#status.error").wait_for()
            assert "CRC-32" not in page.inner_text("#status")
        upload=src
        if i<2:
            upload=Path(tmp)/("kekeke"+"longfilename"*8+".apk")
            if not upload.exists():os.link(src,upload)
        if mobile and i==1:
            # Exercise the slow document provider path even on a fast desktop.
            page.evaluate("""() => {
                const read=Blob.prototype.arrayBuffer
                window.slowReads=2
                Blob.prototype.arrayBuffer=async function(){
                    if(window.slowReads-->0)await new Promise(r=>setTimeout(r,35))
                    return read.call(this)
                }
            }""")
        page.set_input_files("#file",str(upload))
        page.wait_for_selector("#original.loaded",timeout=60000)
        assert page.get_attribute("#target","readonly") is not None
        check_default(page)
        if i<2:
            page.emulate_media(color_scheme="light" if mobile else "dark")
            check_default(page)
            assert page.inner_text("#filename")==upload.name
            page.emulate_media(color_scheme="dark" if mobile else "light")
            page.screenshot(path=str(Path(tempfile.gettempdir())/f"kekeke-loaded-{i}.png"),full_page=True)
            before=page.inner_text("#original")
            page.click("#evidence summary")
            if not mobile:
                assert page.inner_text('[data-i="observation"]').startswith("По наблюдениям автора портов")
            page.context.route("https://**",lambda route:route.fulfill(status=200,body="test"))
            for url in ["https://www.reddit.com/r/EmulationOnAndroid/comments/1xblifq/case_study_on_android_and_hyperos_cpu_boosting/","https://www.reddit.com/r/EmulationMediatekMali/comments/1y08bi1/i_changed_sakuras_package_name_to_antutu_on_my/","https://www.mi.com/global/support/faq/details/KA-527973/","https://www.mi.com/global/support/faq/details/KA-528038/"]:
                item=page.locator(f'#evidence a[href="{url}"]')
                assert item.get_attribute("rel")=="noopener noreferrer"
                with page.expect_popup() as popup:item.click()
                assert popup.value.url==url
                popup.value.close()
                assert page.inner_text("#original")==before and page.is_visible("#options")
            page.click("#evidence summary")
            dates=json.loads(Path('docs/dates.js').read_text(encoding="utf8")[15:])
            menu=lambda:page.locator("#category option").evaluate_all("items=>items.map(x=>x.value)")
            state=lambda:(page.input_value("#category"),page.input_value("#target"))
            categories=menu()
            names=json.loads(Path("docs/names.js").read_text(encoding="utf8")[15:])
            groups=json.loads(Path("docs/profiles.js").read_text(encoding="utf8")[15:])
            oneplus=json.loads(Path("docs/oneplus.js").read_text(encoding="utf8")[15:])
            pick=lambda source,*keys:set(sum((source[key] for key in keys),[]))
            only={"HyperOS":["power_app_cfg","SUPER CORE","game_app_category_emotion","game_app_category_night","packageForNativeThread"],"OxygenOS":["Game Space","Refresh Rate","ColorX"]}
            lists={"games":{"HyperOS":pick(groups,"game","game2","pubg","yuanshen"),"OxygenOS":pick(oneplus,"thermal_control")},
                   "bench":{"HyperOS":{name for name in pick(groups,"evaluation","arvr") if "speedtest" not in name},"OxygenOS":pick(oneplus,"bench")}}
            lists.update({key:{"HyperOS":set(groups[key])} for key in only["HyperOS"]})
            lists.update({key:{"OxygenOS":set(oneplus[key])} for key in only["OxygenOS"]})
            known={firmware:set().union(*(item.get(firmware,set()) for item in lists.values())) for firmware in only}
            both=known["HyperOS"]&known["OxygenOS"]
            popular={"com.mobile.legends","com.tencent.ig","com.activision.callofduty.shooter","com.kiloo.subwaysurf","com.miHoYo.GenshinImpact"}
            lists["quick"]={firmware:popular&known[firmware] for firmware in only}
            pinned=set(json.loads(Path("oneplus-lists.json").read_text(encoding="utf8"))["lists"]["refresh_rate_2"]["packages"])
            assert not pinned&known["OxygenOS"] and set(oneplus["60 Hz"])==pinned&(lists["games"]["HyperOS"]|lists["bench"]["HyperOS"])
            assert not (lists["games"]["HyperOS"]|lists["bench"]["HyperOS"])&set(groups["list60"]+groups["list60_game"])
            assert "com.antutu.ABenchMark" in both and popular<=known["HyperOS"]|known["OxygenOS"]
            assert categories==["quick","custom","games","bench",*only["HyperOS"],*only["OxygenOS"]]
            assert page.locator("#category optgroup").count()==1
            assert page.is_visible(".filters") and page.is_visible("#both")
            assert page.evaluate("document.querySelector('.filters').getBoundingClientRect().top>=document.querySelector('.panel').getBoundingClientRect().bottom")
            def check_lists(firmware):
                stars=both if len(firmware)==2 else set()
                for category in menu():
                    if category=="custom":continue
                    page.select_option("#category",category)
                    options=page.locator("#profile option").evaluate_all("items=>items.map(x=>[x.value,x.text])")
                    ids=[package for package,_ in options]
                    expected=set().union(*(lists[category].get(f,set()) for f in firmware))
                    if "OxygenOS" in firmware and category in ["quick","games","bench"]:expected-=pinned
                    assert len(ids)==len(set(ids)) and set(ids)==expected,category
                    order=[(package not in stars,dates.get(package,{}).get("date","9999")) for package in ids]
                    assert order==sorted(order) and not any(re.search(r'\d{4}-\d{2}',label) for _,label in options)
                    assert all((STAR if package in stars else "")+names.get(package,package)==label for package,label in options)
                    assert page.input_value("#target")==ids[0]
                    if category=="bench":assert page.is_visible("#heat")
            check_lists(["HyperOS","OxygenOS"])
            for language in ["fr","de","ja","he","zh-Hant","sr-Latn","ar" if mobile else "ru"]:
                page.select_option("#lang",language)
                page.wait_for_selector(f"html[lang='{language}']")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),language
            page.select_option("#category","bench")
            page.select_option("#profile","com.antutu.ABenchMark")
            page.uncheck("#hyper")
            assert menu()==["quick","custom","games","bench",*only["OxygenOS"]] and page.is_hidden("#both")
            assert state()==("bench","com.antutu.ABenchMark")
            check_lists(["OxygenOS"])
            # Turning off the last firmware turns the other one on.
            page.click("#oxygen")
            assert page.is_checked("#hyper") and not page.is_checked("#oxygen")
            assert menu()==["quick","custom","games","bench",*only["HyperOS"]] and page.input_value("#target")==page.input_value("#profile")!=""
            check_lists(["HyperOS"])
            page.click("#hyper")
            assert page.is_checked("#oxygen") and not page.is_checked("#hyper")
            page.select_option("#category","custom")
            page.fill("#target","my.own.name")
            page.check("#hyper")
            assert state()==("custom","my.own.name") and page.is_visible("#both") and menu()==categories
            # Saved names must return with a filter off and from categories that no longer exist.
            key="kekeke.last."+page.inner_text("#original")
            saved=page.evaluate("key=>localStorage.getItem(key)",key)
            dropped=next(package for package in groups["list60"] if package not in known["HyperOS"]|known["OxygenOS"])
            for old,package,expected in [("OnePlus · bench","com.primatelabs.geekbench7","bench"),("list60",dropped,"custom"),("yuanshen","com.miHoYo.GenshinImpact","games")]:
                page.evaluate("([key,value])=>localStorage.setItem(key,value)",[key,json.dumps({"target":package,"category":old})])
                # The pinned name is the opposite case: it must turn OxygenOS off.
                page.set_checked("#oxygen",expected=="games")
                page.evaluate("window.slowReads=2")
                page.set_input_files("#file",str(upload))
                page.wait_for_selector("#remembered:visible")
                assert state()==(expected,package) and page.is_checked("#oxygen")==(expected=="bench")
            page.check("#oxygen")
            page.evaluate("([key,value])=>value===null?localStorage.removeItem(key):localStorage.setItem(key,value)",[key,saved])
            page.select_option("#category","games")
            assert page.input_value("#target")==page.input_value("#profile")
            assert page.get_attribute("#target","readonly") is not None
            page.select_option("#category","bench")
            page.select_option("#profile","com.antutu.ABenchMark")
            assert page.is_visible("#heat") and page.input_value("#target")=="com.antutu.ABenchMark"
            assert page.locator("#profile option:checked").inner_text()==STAR+"AnTuTu Benchmark"
            assert not page.evaluate("localStorage.getItem('kekeke.last.org.before.port')")
        page.select_option("#category","custom")
        assert page.is_editable("#target") and page.is_hidden("#profile")
        for bad in ["","one","a..b","0a.b","a.1","a._b","org.кино","a-b.c","a.b ","a.b.","a."+"x"*254,page.inner_text("#original")]:
            page.fill("#target",bad)
            assert page.is_disabled("#build") and page.inner_text("#status"),bad
        for good in ["a.B","Dev.Port_2.test9","com.antutu.ABenchMark"]:
            page.fill("#target",good)
            assert page.is_enabled("#build"),good
        assert page.is_visible("#heat")
        name="org.Test_2.copy" if mobile else "com.tencent.ig"
        if mobile:page.fill("#target",name)
        else:
            page.select_option("#category","quick")
            page.select_option("#profile",name)
        assert not page.locator("#shared").count()
        modules={root+str(f.relative_to("docs").as_posix()) for f in Path("docs").rglob("*.js")}
        assert set(requests)<=modules,requests
        requests.clear()
        page.evaluate("""() => {
            window.steps=[]
            const status=document.querySelector('#status')
            new MutationObserver(()=>steps.push(status.textContent)).observe(status,{childList:true})
        }""")
        page.click("#build")
        page.wait_for_selector("#save:visible, #status.error:visible",timeout=120000)
        assert page.is_visible("#save"),page.inner_text("#status")
        assert not requests,requests
        steps=page.evaluate("steps")
        if i==1:assert any("100%" in text and "ZIP" not in text and "SHA-256" not in text for text in steps),steps
        for stage in ["ZIP","SHA-256","RSA"]:
            assert any(stage in text for text in steps),steps
        assert page.is_hidden("progress") and page.locator("#status.active").count()==0
        filename=upload.stem+"-"+name+".apk"
        assert page.locator("a[download]").count()==1
        assert page.inner_text("#save")==page.get_attribute("#save","download")==filename
        if i<2:
            page.select_option("#lang","ru")
            page.wait_for_selector("html[lang=ru]")
            assert page.inner_text("#status").startswith("APK готов · ")
            assert page.evaluate("""() => {
                const link=document.querySelector('#save'), box=link.getBoundingClientRect()
                return box.top>=document.querySelector('#status').getBoundingClientRect().bottom &&
                  box.left>=0 && box.right<=innerWidth && link.scrollWidth<=link.clientWidth+1
            }""")
            if mobile:assert page.locator("#save").bounding_box()["height"]>45
        with page.expect_download() as dl:page.click("#save")
        assert dl.value.suggested_filename==filename
        dest=Path(tmp)/f"out{i}.apk"
        dl.value.save_as(dest)
        keys.append(verify(src,dest,name))
        if i<2:
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.screenshot(path=str(Path(tempfile.gettempdir())/f"kekeke-ready-{i}.png"),full_page=True)
            initial=page.get_attribute("#save","href")
            with page.expect_download() as again:page.click("#save")
            second=Path(tmp)/"again.apk"
            again.value.save_as(second)
            assert filecmp.cmp(dest,second,shallow=False) and initial==page.get_attribute("#save","href")
            page.select_option("#category","games")
            assert page.is_hidden("#save") and not page.get_attribute("#save","href")
            page.reload()
            page.wait_for_selector("#drop:enabled")
            page.set_input_files("#file",updated)
            page.wait_for_selector("#remembered")
            assert page.input_value("#target")==name and page.is_editable("#target")==mobile
            assert page.input_value("#category")==("custom" if mobile else "quick")
            assert page.is_hidden("#save") and page.is_enabled("#build")
            if mobile:page.fill("#target","another.test")
            else:page.select_option("#profile","com.kiloo.subwaysurf")
            assert page.is_hidden("#remembered")
            page.set_input_files("#file",other)
            page.get_by_text("org.second.port",exact=True).wait_for()
            check_default(page)
            page.select_option("#category","bench")
            page.select_option("#profile","com.antutu.ABenchMark")
            page.click("#build")
            page.wait_for_selector("#save")
            page.set_input_files("#file",updated)
            page.wait_for_selector("#remembered")
            assert page.input_value("#target")==name
            page.set_input_files("#file",other)
            page.get_by_text("org.second.port",exact=True).wait_for()
            assert page.input_value("#category")=="bench" and page.input_value("#profile")=="com.antutu.ABenchMark"
            page.evaluate("localStorage.setItem('kekeke.last.org.before.port','{')")
            page.set_input_files("#file",updated)
            page.get_by_text("org.before.port",exact=True).wait_for()
            check_default(page)
            assert page.is_enabled("#build")
            page.set_input_files("#file",same)
            page.locator("#original").filter(has_text="com.antutu.ABenchMark").wait_for()
            check_default(page)
            assert page.is_disabled("#build") and page.inner_text("#status")
            page.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}})")
            page.reload()
            page.wait_for_selector("#drop:enabled")
            page.set_input_files("#file",updated)
            page.wait_for_selector("#original.loaded")
            check_default(page)
            page.click("#build")
            page.wait_for_selector("#save")
        page.set_input_files("#file",str(corrupt))
        page.get_by_text("CRC-32",exact=False).wait_for()
        assert page.is_hidden("#save") and page.is_hidden("#options")
        page.close()
    assert len(set(keys))==1
    browser.close()
    server.shutdown()



