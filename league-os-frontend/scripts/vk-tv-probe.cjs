// Real VK embed smoke test. No credentials. Use only public videos allowed for embedding.
const { chromium } = require('playwright');
const http = require('node:http');
const urls = process.argv.slice(2);
if (
    urls.length !== 2 ||
    urls.some(
        (u) =>
            !/^https:\/\/vkvideo\.ru\/video_ext\.php\?oid=-?\d+&id=\d+$/.test(
                u,
            ),
    )
)
    throw Error('Provide two public VK embed URLs (?oid=...&id=...)');
const html = `<!doctype html><meta charset="utf-8"><button>Watch</button><div></div>
<script src="https://vk.ru/js/api/videoplayer.js"></script><script>
let player, index=0, sought=false, finishing=false;
const urls=${JSON.stringify(urls)};
function run(){
 player?.destroy();
 let iframe=document.createElement('iframe');
 iframe.width=800; iframe.height=450;
 iframe.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';
 iframe.src=urls[index]+'&js_api=1&autoplay=0';
 document.querySelector('div').replaceChildren(iframe);
 player=VK.VideoPlayer(iframe);
 let first=false;
 for (const ev of ['inited','started','resumed','paused','seeked','timeupdate','adStarted','adCompleted','error','autoplaySoundProhibited','ended'])player.on(ev,data=>{
 const t=player.getCurrentTime(), d=player.getDuration();
 if(ev!=='timeupdate'||!first)console.log(JSON.stringify({index,ev,t,d,error:data.errorCode}));
 if(ev==='inited'){player.mute();player.play()}
 if(ev==='timeupdate' && d>40 && t>0){
 first=true;
 if(index===1&&t>=2){window.done=true;console.log('HANDOFF_OK');return}
 if(!index&&!sought){sought=true;player.seek(30)}
 else if(!index&&sought&&!finishing&&t>=30&&t<=36){
   finishing=true;console.log('SEEK_OK');player.seek(d-6);
   setTimeout(()=>{if(!index){console.log('CLOCK_SWITCH');index++;run()}},5000)
 }
 }
 if(ev==='ended'&&!index){index++;run()}
 });
}
document.querySelector('button').onclick=run
</script>`;
(async () => {
    const server = http.createServer((req, res) =>
        res.writeHead(200, { 'Content-Type': 'text/html' }).end(html),
    );
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    let b;
    try {
        b = await chromium.launch({ channel: 'msedge', headless: true });
        const page = await b.newPage();
        page.on('console', (m) => {
            if (
                m.type() === 'log' &&
                /^(\{"index"|SEEK_OK|CLOCK_SWITCH|HANDOFF_OK)/.test(m.text())
            )
                console.log(m.text());
        });
        page.on('pageerror', (e) => console.log(e.message.slice(0, 120)));
        page.on('response', (r) => {
            if (/video_ext.php|videoplayer.js/.test(r.url()))
                console.log(new URL(r.url()).pathname, r.status());
        });
        page.on('requestfailed', (r) => {
            if (
                r.isNavigationRequest() ||
                r.resourceType() === 'media' ||
                r.url().includes('videoplayer.js')
            )
                console.log(new URL(r.url()).hostname, r.failure()?.errorText);
        });
        if (process.env.VK_PROBE_SITE === 'league') {
            await page.goto('https://liga-dvora.ru/', { waitUntil: 'commit' });
            await page.setContent(html);
        } else
            await page.goto('http://127.0.0.1:' + server.address().port, {
                timeout: 20000,
            });
        await page.getByText('Watch').click();
        await page
            .waitForFunction(() => window.done, null, { timeout: 60000 })
            .catch(async () => {
                for (const frame of page.frames())
                    console.log(
                        'frame',
                        new URL(frame.url()).hostname,
                        (
                            await frame
                                .locator('body')
                                .innerText({ timeout: 2000 })
                                .catch(() => '')
                        ).slice(0, 240),
                    );
                throw Error('No automatic transition within 60 seconds');
            });
    } finally {
        await b?.close();
        server.close();
    }
})().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
});
