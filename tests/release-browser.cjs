// Run with Playwright installed against the extracted web build, not the source tree.
const { chromium } = require('playwright');
const { PNG } = require('pngjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const [url, out, profile = 'desktop'] = process.argv.slice(2);
const sizes = { desktop: [1440,900], portrait: [390,844], phone: [844,390] };

async function run() {
  assert(url && out && sizes[profile], 'Pass the web release URL, evidence folder, and viewport profile.');
  fs.mkdirSync(out,{recursive:true});
  const [width,height] = sizes[profile];
  const touch = profile !== 'desktop';
  const browser = await chromium.launch({executablePath:process.env.IRON_BROWSER_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width,height},hasTouch:touch});
    const errors = [];
    const responses = [];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if (message.type()==='error') errors.push(message.text());});
    page.on('response',response=>{if (response.status()>=400) errors.push(response.status()+' '+response.url());});
    page.on('response',response=>responses.push(response.url()));
    await page.goto(url);
    await page.locator('#btnNew').click({timeout:120000});
    await page.getByRole('button',{name:'Choose robot'}).click();
    await page.getByRole('button',{name:/Super Robot/}).click();
    await page.getByRole('button',{name:'Begin the story'}).click();
    await page.locator('#story .dlg').waitFor({state:'visible'});
    await page.locator('#btnSkip').click();
    await page.getByRole('button',{name:'Begin',exact:true}).click();
    await page.evaluate(mode=>{QUALITY.set(mode); MAP.resize();},touch ? 'low' : 'high');
    await page.waitForSelector('#phaseBanner',{state:'hidden'});

    const frameState = () => page.evaluate(()=>{
      const hero = G.map.find('rei');
      return {x:hero.x,y:hero.y,en:hero.en,will:hero.will,braced:!!hero.buf.braced,used:!!hero.maneuverUsed};
    });
    const tile = async ({x,y}) => {
      const point = await page.evaluate(({x,y})=>{
        const canvas = document.querySelector('#mapCanvas');
        const bounds = canvas.getBoundingClientRect();
        const [vx,vy] = MAP.point(x+.5,y+.5);
        return [bounds.x+vx*bounds.width/canvas.clientWidth,bounds.y+vy*bounds.height/canvas.clientHeight];
      },{x,y});
      if (touch) await page.touchscreen.tap(...point);
      else await page.mouse.click(...point);
    };
    const measure = async name => {
      await page.screenshot({path:out+'/'+name+'.png'});
      const image = PNG.sync.read(await page.locator('#mapCanvas').screenshot());
      const histogram = Array(32).fill(0);
      let edges=0, sum=0, sum2=0;
      const luma = at => image.data[at]*.2126+image.data[at+1]*.7152+image.data[at+2]*.0722;
      for (let y=0; y<image.height; y+=3) for (let x=0; x<image.width; x+=3) {
        const i=(y*image.width+x)*4, l=luma(i);
        histogram[Math.floor(l/8)]++;
        sum+=l; sum2+=l*l;
        if (x && Math.abs(l-luma(i-12))>24) edges++;
      }
      const n=histogram.reduce((a,b)=>a+b,0);
      const metrics = {lumaBins:histogram.filter(Boolean).length, edgeDensity:+(edges/n).toFixed(3),
        luminanceStdDev:+Math.sqrt(sum2/n-(sum/n)**2).toFixed(2)};
      assert(metrics.lumaBins>=15 && metrics.edgeDensity>.01,'Tactical canvas contains board detail.');
      return metrics;
    };

    const before = await frameState();
    await tile(before);
    await page.waitForFunction(()=>MAP.ui.mode==='moving');
    if (!touch) {
      await tile(before);
      assert(await page.getByRole('button',{name:/Anchor Stance.*Advance first/}).isDisabled());
      await page.locator('#actMenu').getByRole('button',{name:'Move',exact:true}).click();
    }
    const destination = await page.evaluate(()=>{
      const u=MAP.ui.sel;
      for (const cell of MAP.ui.range.tiles) {
        const [x,y]=cell.split(',').map(Number);
        if (Math.abs(x-u.x)+Math.abs(y-u.y)!==1 || G.map.unitAt(x,y) || G.map.secrets.some(s=>s.x===x&&s.y===y)) continue;
        return {x,y};
      }
      throw Error('No adjacent terrain in reach');
    });
    await tile(destination);
    if (touch) await tile(destination);
    await page.waitForFunction(()=>MAP.ui.mode==='menu');
    const advanced = await frameState();
    await page.getByRole('button',{name:/Anchor Stance.*20 EN/}).click();
    const braced = await frameState();
    assert.equal(braced.en,advanced.en-20);
    assert.equal(braced.will,advanced.will+8);
    assert(braced.braced && braced.used);
    assert(await page.getByRole('button',{name:/Anchor Stance.*Spent this mission/}).isDisabled());
    const metrics = await measure('advance-and-brace');
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.equal((await frameState()).x,braced.x);
    assert.equal((await frameState()).y,braced.y);
    await page.locator('#btnThreat').click();
    assert(await page.locator('#btnThreat').evaluate(el=>el.classList.contains('on')));

    // Inject a lethal vital-unit state to reach the actual defeat/retry screen quickly.
    await page.evaluate(()=>{
      const hero=G.map.find('rei'), attacker=G.map.units.find(u=>u.team==='enemy');
      const adjacent=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>[hero.x+dx,hero.y+dy])
        .find(([x,y])=>G.map.tile(x,y)!=='x' && !G.map.unitAt(x,y));
      assertFixture(adjacent);
      [attacker.x,attacker.y]=adjacent;
      attacker.buf.strike=true;
      hero.hp=1;
      SAVE.settings.anim='off';
      SAVE.settings.defAuto=true;
      function assertFixture(condition) { if (!condition) throw new Error('Missing adjacent attack tile'); }
    });
    await page.locator('#btnEnd').click();
    await page.getByRole('heading',{name:'Defeat',exact:true}).waitFor();
    await page.screenshot({path:out+'/defeat.png'});
    await page.getByRole('button',{name:/^Retry/}).click();
    await page.getByRole('button',{name:'Begin',exact:true}).click();
    await page.waitForSelector('#phaseBanner',{state:'hidden'});
    const retried = await frameState();
    assert.deepEqual(retried,before);
    assert(responses.some(path=>path.endsWith('.webp')),'Test reached the compressed web build.');
    assert.deepEqual(errors,[]);
    const stats = await page.evaluate(()=>({quality:QUALITY.summary(),board:BOARD3D.diagnostics()}));
    fs.writeFileSync(out+'/report.json', JSON.stringify({profile,width,height,metrics,stats,
      verified:['deployed Gigas','moved via real input','activated and spent Anchor Stance','prevented undo after commitment','toggled threat','retried after fixture defeat'],errors},null,2));
    console.log('PASS '+profile,JSON.stringify({metrics,stats}));
  } finally { await browser.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
