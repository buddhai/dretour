"""Run through the real Supabase JS client against disposable local PostgREST.
The fixture substitutes only the endpoint and auth issuer.
"""
import base64, hashlib, hmac, http.server, json, os, sys, threading, time
from pathlib import Path
from urllib.request import Request, urlopen
from playwright.sync_api import sync_playwright

VERSION = sys.argv[1]
REST = 'http://127.0.0.1:' + os.environ['PGRST_SERVER_PORT']
ROOT = Path(__file__).resolve().parents[1]
A = '11111111-1111-4111-8111-111111111111' if VERSION == 'v1' else '33333333-3333-4333-8333-333333333333'
B = '22222222-2222-4222-8222-222222222222'
SECRET = os.environ['PGRST_JWT_SECRET'].encode()

def b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b'=')

def make_session(uid):
    data = dict(sub=uid, role='authenticated', aud='authenticated', exp=int(time.time()+3600))
    token = b'.'.join(b64(json.dumps(obj).encode()) for obj in [{'alg':'HS256','typ':'JWT'},data])
    sig = hmac.new(SECRET,token,hashlib.sha256).digest()
    return dict(access_token=(token+b'.'+b64(sig)).decode(), token_type='bearer', expires_at=data['exp'],
                expires_in=3600, refresh_token='local-only', user=dict(id=uid,role='authenticated'))

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

def main():
    os.chdir(ROOT)
    server = http.server.ThreadingHTTPServer(('127.0.0.1',0), Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}/'
    errors, requests = [], []
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
        def open_page(uid, previous=None):
            page=browser.new_page(viewport={'width':390,'height':844},service_workers='block')
            page.set_default_timeout(8000)
            page.on('pageerror',lambda e:errors.append(str(e)))
            def send(route):
                req=route.request
                if '/rest/v1/' in req.url:
                    path = req.url.split('/rest/v1/')[1]
                    requests.append((req.method,path.split('?')[0]))
                    resp=route.fetch(url=REST+"/"+path)
                    route.fulfill(response=resp,headers={**resp.headers,"access-control-allow-origin":"*"})
                elif req.url.endswith('/auth/v1/logout?scope=local'):
                    route.fulfill(status=204)
                else: route.abort()
            def local_config(route):
                src=(ROOT/'supabase-sync.js').read_text().replace('https://qqptbwoijgvtkpaxtnda.supabase.co',base.rstrip('/'))
                route.fulfill(status=200,content_type='application/javascript',body=src)
            page.route('**/supabase-sync.js*',local_config)
            page.route('**/rest/v1/**',send)
            page.route('**/auth/v1/**',send)
            page.route('https://**/*',lambda route:route.abort())
            session = json.dumps(make_session(uid))
            page.add_init_script('if(!sessionStorage.fixture){sessionStorage.fixture="1";localStorage.setItem("sb-127-auth-token", JSON.stringify('+session+'))}')
            if previous:
                page.add_init_script('localStorage.setItem("dretour.v1.auth","kakao");localStorage.setItem("dretour.v1",JSON.stringify('+json.dumps(previous)+'))')
            page.goto(base+'#/tour')
            page.wait_for_function("document.querySelector('[data-sync]')?.dataset.state === 'saved'")
            return page

        def wait_saved(pg):
            pg.wait_for_function("""()=>{let u=DRETOUR_SYNC.getUser();
              let d=JSON.parse(localStorage.getItem('dretour.v1.user.'+u.id));
              return d.tours.length && d.tours.every(t=>!t._dirty && t._base)}""")
        def data(pg):
            return pg.evaluate("JSON.parse(localStorage.getItem('dretour.v1.user.'+DRETOUR_SYNC.getUser().id))")
        def shop(pg):
            return data(pg)['tours'][0]['shops'][0]
        a=open_page(A)
        a.locator('[data-act=quick-shop]').first.click()
        a.click('.shop-card')
        a.click('[data-act=new-dress]')
        a.click('[data-line=bell]')
        a.click('[data-tab=detail]')
        a.click('[data-id=beads_fine]')
        a.click('[data-value=hem]')
        a.click('[data-act=face][data-id=back]')
        a.click('[data-tab=top]')
        a.click('[data-value=vback]')
        a.click('[data-act=toggle-draw]')
        a.locator('#v050-stage svg').click()
        a.click('[data-act=toggle-draw]')
        a.click('[data-tab=etc]')
        a.fill('#memo','기기 A')
        a.click('[data-act=save-dress]')
        a.click('[data-modal=ok]')
        a.click('[data-tab=etc]')
        a.fill('#memo','메모만')
        a.fill('#extra','0')
        a.click('[data-act=save-dress]')
        a.click('[data-modal=cancel]')
        wait_saved(a)
        assert ('POST','rpc/save_dretour') in requests
        assert (('POST','fits') in requests) == (VERSION=='v1'), requests
        # Verify DB policy without relying on the application's owner filter.
        for who, count in [(A, 1), (B, 0)]:
            for table, expected in [('tours', count), ('tour_shops', count), ('fits', 2*count)]:
                request = Request(REST+'/'+table+'?select=id', headers={
                    'Authorization': 'Bearer ' + make_session(who)['access_token']})
                with urlopen(request, timeout=5) as response:
                    assert len(json.load(response)) == expected, table
        previous=data(a)
        other=open_page(B, previous)
        assert data(other)['tours']==[]
        other.goto(base+'#/my')
        other.wait_for_selector('.my-screen')
        assert not other.locator('[data-act=import-previous], [data-act=import-guest]').count()
        copy=open_page(A, previous)
        copy.goto(base+'#/my')
        copy.wait_for_selector('[data-act=import-previous]')
        copy.goto(base+'#/tour')
        d, note=shop(copy)['dresses']
        assert d['beads'] and d['backline']=='vback' and d['placement']=='hem'
        assert d['drawing']['actions'][0]['side']=='back' and d['extra'] is None
        assert note['line'] is None and note['extra']==0 and note['memo']=='메모만'
        print(VERSION,'round trip, isolation, different device, memo-only, zero and null OK')
        if VERSION=='v2':
            # Deliberately invalid fee must roll back both the parent and the shop.
            result=copy.evaluate("""async () => {
              const uid=DRETOUR_SYNC.getUser().id;
              const t=JSON.parse(localStorage.getItem('dretour.v1.user.'+uid)).tours[0];
              t.shops[0].name='rollback';
              t.shops[0].dresses[0].extra=1e12;
              try { await DRETOUR_SYNC.pushTour(uid,t,t._base,new Date().toISOString()); return false; }
              catch (e) {const [after] = await DRETOUR_SYNC.pullAll(uid);
                return e.code==='22003' && after.shops[0].name!=='rollback' && after.updatedAt===t._base;}
            }""")
            assert result
            print('transaction rollback OK')
        # A stale device must never replace a more recent version.
        a.locator('.dress-card').first.click()
        a.click('[data-tab=etc]')
        a.fill('#memo','최신')
        a.click('[data-act=save-dress]')
        a.click('[data-modal=cancel]')
        wait_saved(a)
        copy.click('.shop-card')
        copy.locator('.dress-card').first.click()
        copy.click('[data-tab=etc]')
        copy.fill('#memo','다른 기기')
        copy.click('[data-act=save-dress]')
        copy.click('[data-modal=cancel]')
        copy.click('.topbar [data-act=go]')
        copy.wait_for_selector('[data-sync][data-state=conflict]')
        assert shop(open_page(A))['dresses'][0]['memo']=='최신'
        print(VERSION,'concurrent edit detected OK')
        # Interrupted connection, reload, automatic recovery, deletion.
        a.context.set_offline(True)
        a.locator('.dress-card').last.click()
        a.click('[data-tab=etc]')
        a.click('[data-act=delete-fit]')
        a.click('[data-modal=ok]')
        assert data(a)['tours'][0]['_dirty']
        a.context.set_offline(False)
        wait_saved(a)
        assert len(shop(open_page(A))['dresses'])==1
        a.click('.topbar [data-act=go]')
        a.click('[data-act=toggle-shop-edit]')
        a.click('[data-act=shop-delete-ask]')
        a.click('[data-modal=ok]')
        wait_saved(a)
        assert data(open_page(A))['tours'][0]['shops']==[]
        a.goto(base+'#/my')
        a.click('[data-act=auth-logout]')
        a.wait_for_selector('[data-act=auth-guest]')
        a.click('[data-act=auth-guest]')
        assert not a.locator('.shop-card').count()
        assert not errors,errors
        print(VERSION,'offline recovery, delete and logout OK')
        browser.close()

if __name__=='__main__': main()
