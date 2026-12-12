"""Mobile regression suite. Run from the repo root with python tests/test_flow.py."""
import http.server
import os
import struct
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def main():
    os.chdir(ROOT)
    httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=httpd.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{httpd.server_port}/'
    errors=[]
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
        context=browser.new_context(viewport={'width':390,'height':844}, device_scale_factor=2,
            is_mobile=True,has_touch=True,locale='ko-KR',permissions=['clipboard-read','clipboard-write'])
        page=context.new_page()
        page.set_default_timeout(6000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        def snap(tag):
            if os.getenv('SCREENSHOTS'):
                page.screenshot(path=os.environ['SCREENSHOTS']+'/'+tag+'.png',scale='css')
        def click(act):
            page.locator(f'[data-act="{act}"]').first.click()
        def tab(name): page.click(f'.v050-tab[data-tab="{name}"]')
        def face(side):page.click(f'[data-act=face][data-id={side}]')
        def tool(name):page.click(f'[data-tool={name}]')
        def getdb():return page.evaluate("JSON.parse(localStorage['dretour.v1']).tours[0]")
        def draft():return page.evaluate("""JSON.parse(localStorage['dretour.v1.draft.'+JSON.parse(localStorage['dretour.v1']).tours[0].shops[0].id]).data""")
        def actions():return draft()['actions']
        def line(x1,y1,x2,y2):
            box=page.locator('#v050-stage svg').bounding_box()
            mouse=page.mouse
            mouse.move(box['x']+x1*box['width'],box['y']+y1*box['height'])
            mouse.down()
            mouse.move(box['x']+x2*box['width'],box['y']+y2*box['height'],steps=12)
            mouse.up()
        def png(action,dims):
            with page.expect_download(timeout=10000) as download: click(action)
            path=download.value.path()
            payload=path.read_bytes()
            assert payload.startswith(b'\x89PNG') and struct.unpack('>II',payload[16:24])==dims
            assert len(payload)>10000
            if os.getenv('SCREENSHOTS'):Path(os.environ['SCREENSHOTS'],action+'.png').write_bytes(payload)
        page.goto(base)
        page.wait_for_selector('.cover-screen')
        page.evaluate("navigator.serviceWorker.ready")
        page.wait_for_function("!!navigator.serviceWorker.controller")
        assert page.evaluate('DRETOUR_SYNC.isReady()')
        click('auth-guest')
        page.wait_for_selector('.home-screen')
        snap('home')
        assert page.locator('.quick-shop-chip').count()==5
        click('quick-shop')
        assert getdb()['shops'][0]['addr']
        click('shop-sheet-open')
        click('add-shop')
        assert page.is_visible('.sheet')
        page.fill('#shop-name-input','ㅁㅈ')
        assert page.locator('.sug').count()
        page.press('#shop-name-input','ArrowDown')
        page.press('#shop-name-input','Enter')
        page.press('#shop-name-input','Enter')
        page.wait_for_selector('.shop-card:nth-child(2)')
        page.click('.home-search-inline')
        page.fill('#explore-search','소유')
        click('explore-add')
        assert len(getdb()['shops'])==3, (errors,[s['name'] for s in getdb()['shops']])
        page.goto(base+'#/tour')
        page.locator('.shop-card').first.click()
        click('shop-info-open')
        page.fill('#shop-ig-input','@dress.test')
        click('shop-info-save')
        assert 'instagram.com/dress.test/' in getdb()['shops'][0]['ig']
        page.click('.cond-card')
        page.fill('#f-base','1900000')
        page.fill('#f-benefit','당일 할인')
        page.fill('#f-close','19:30')
        page.fill('#f-deadline','18:30')
        page.click('.topbar [data-act=go]')
        page.wait_for_selector('.shop-screen')
        page.wait_for_function("JSON.parse(localStorage['dretour.v1']).tours[0].shops[0].quote.base===1900000")
        print('Guest, quick add, search, autocomplete and conditions OK')
        click('new-dress')
        page.wait_for_selector('.fit-screen')
        for width,height in [(320,568),(360,720),(412,915),(768,940),(390,844)]:
            page.set_viewport_size(dict(width=width,height=height))
            assert page.evaluate("""()=>document.body.scrollWidth<=innerWidth &&
                document.querySelector('.v050-actions').getBoundingClientRect().bottom<=innerHeight+1 &&
                document.querySelector('.v050-stage').clientHeight>140""")
            snap('fit-'+str(width))
        outlines=set()
        for key in ['aline','bell','empire','mermaid','semimermaid','slim']:
            page.click(f'[data-line="{key}"]')
            outlines.add(page.locator('#v050-stage clipPath path').first.get_attribute('d'))
        assert len(outlines)==6
        assert page.locator('#v050-stage svg').count()==1
        page.click('[data-line=aline]')
        line(.46,.5,.55,.5)
        assert not actions()
        tab('top')
        for k in ['square','vneck','boat','halter','scoop','longsleeve','spaghetti','oneshoulder','capsleeve','straight','sweetheart','offshoulder']:
            page.click(f'[data-act=v50-top][data-id={k}]')
            assert draft()['v050Top']==k
        tab('skirt')
        page.click('[data-value=풍성]')
        for k in ['swag','tiers','ruffles','pleats','petals']:
            page.click(f'[data-act=v50-overskirt][data-id={k}]')
            assert page.locator(f'[data-overskirt={k}]').count()
        tab('fabric')
        for k in ['튤','오간자','미카도','레이스','새틴']:
            page.click(f'[data-act=v50-fabric][data-value="{k}"]')
            assert draft()['fabric']==k
        tab('detail')
        for k in ['pearls','beads','drape','bow','waistflower','none','floral']:
            page.click(f'[data-act=v50-detail][data-id={k}]')
        page.click('[data-value=bodice]')
        tool('veil')
        snap('designed')
        print('6 silhouettes, 12 tops, 5 skirts, fabrics, ornaments and mobile layouts OK')
        click('toggle-draw')
        page.click('[data-act=focus][data-id=top]')
        page.click('[data-act=mirror]')
        tool('flower')
        page.locator('[data-act=color]').nth(1).click()
        page.locator('#v050-stage svg').tap()
        assert len(actions())==2
        tool('undo')
        assert not actions()
        tool('redo')
        assert len(actions())==2
        page.click('[data-act=mirror]')
        tool('pen')
        line(.4,.53,.6,.53)
        tool('erase')
        line(.5,.4,.5,.65)
        assert len([s for s in actions() if s['tool']=='pen'])==2
        tool('undo')
        tool('undo')
        assert len(actions())==2
        tool('clear')
        page.click('[data-modal=ok]')
        assert not actions()
        tool('undo')
        assert len(actions())==2
        page.click('[data-act=focus][data-id=full]')
        tool('bead')
        line(.43,.69,.57,.72)
        before=actions()
        assert len(before[-1]['pts'])>4
        snap('drawing')
        face('back')
        assert not page.locator('[data-strokes]>*').count()
        tool('pen')
        line(.45,.42,.55,.47)
        assert len(actions())==len(before)+1
        tool('undo')
        assert actions()==before
        tool('redo')
        snap('back')
        click('toggle-draw')
        tab('top')
        page.click('[data-value=vback]')
        page.click('[data-value=corset]')
        face('front')
        click('hold')
        click('fav')
        tab('etc')
        page.fill('#memo','메모 & <레이스>')
        page.fill('#extra','180000')
        click('sheet-open')
        page.click('[data-key=condition][data-value=샘플]')
        page.click('[data-act=sheet-light][data-value=on]')
        page.fill('#sheet-hold-reason','백업')
        page.keyboard.press('Escape')
        snap('note')
        original=draft()
        context.set_offline(True)
        page.reload()
        page.wait_for_selector('.fit-screen')
        assert original==draft()
        assert page.locator('[data-strokes]>*').count()==len(before)
        png('export-dress',(2160,1560))
        click('save-dress')
        page.click('[data-modal=cancel]')
        page.wait_for_function("document.querySelector('.art-preview')?.naturalWidth===432")
        snap('shop')
        d=getdb()['shops'][0]['dresses'][0]
        assert d['drawing']['actions']==original['actions']
        for k in ('skirt','v050Top','v050Detail','overskirt','backline','closure','condition','lighting',
            'hold','fav','extra','memo','placement','veil','fabric','holdReason'): assert d[k]==original[k],k
        page.click('.dress-card')
        face('back')
        assert page.locator('[data-strokes]>*').count()==1
        page.click('.fit-top [data-act=go]')
        page.click('.shop-screen [data-href="#/compare"]')
        page.wait_for_function("document.querySelector('.art-preview')?.naturalWidth===432")
        page.locator('.pick-toggle').nth(1).click()
        page.locator('.pick-toggle').first.click()
        assert getdb()['pick']==getdb()['shops'][0]['id']
        assert page.locator('.pick-toggle.is-on').count()==1
        png('save-summary',(1800,2128))
        click('copy-summary')
        assert '1픽' in page.evaluate('navigator.clipboard.readText()')
        snap('compare')
        print('Front/back, mirror, undo/redo, eraser, offline reload, thumbnails, compare, PNG and copy OK')
        for route,selector in [('encyclopedia','.ency-name'),('guides','.guide-list-title'),('guide/0','.guide-hero-title'),('my','.my-menu')]:
            page.goto(base+'#/'+route)
            page.wait_for_selector(selector)
        assert await_static_only(page)
        click('auth-kakao')
        page.wait_for_selector("#toast.show", timeout=8500)
        assert page.locator('.my-login-btn').count()
        assert not errors,errors
        print('Offline guide, navigation, cache scope and login failure OK')
        browser.close()

def await_static_only(page):
    return page.evaluate("""async () => {
      let keys=await caches.keys(), shell=await caches.open(keys.find(k=>k.startsWith('dretour-v')));
      let items=await shell.keys();
      return items.length>=20 && items.every(r=>r.url.startsWith(location.origin+'/')&&!r.url.includes('/rest/'));
    }""")

if __name__=='__main__':main()
