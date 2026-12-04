// Exercise the real sign-in form and Supabase JS client with disposable HTTP responses.
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
for (const engine of [chromium,webkit]) {
  const browser=await engine.launch()
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'})
    const account={id:'11111111-1111-4111-8111-111111111111',email:'reader@example.test',aud:'authenticated',role:'authenticated',user_metadata:{}}
    const enc=value=>Buffer.from(JSON.stringify(value)).toString('base64url')
    const expires=Math.floor(Date.now()/1000)+3600
    const token=[enc({alg:'HS256',typ:'JWT'}),enc({sub:account.id,aud:account.aud,exp:expires}),enc('fixture')].join('.')
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    let attempts=0
    await page.route('http://127.0.0.1:4199/**',async route=>{
      const req=route.request(), path=new URL(req.url()).pathname
      const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE,OPTIONS'}
      if (req.method()==='OPTIONS') return route.fulfill({status:204,headers})
      if (path.endsWith('/token')) {
        attempts++
        const body=req.postDataJSON()
        if(body.password!=='fixture-password') return route.fulfill({status:400,headers,json:{code:'invalid_credentials',message:'Invalid login credentials'}})
        assert.equal(body.email,account.email)
        return route.fulfill({headers,json:{access_token:token,token_type:'bearer',refresh_token:'fixture-refresh',expires_in:3600,expires_at:expires,user:account}})
      }
      if(path.endsWith('/user')) return route.fulfill({headers,json:account})
      if(path.endsWith('/subjects') && req.method()==='GET') return route.fulfill({headers,json:[{id:account.id,client_id:'books',name:'Books',color:'#24766a',user_id:account.id,created_at:new Date().toISOString()}]})
      return route.fulfill({headers,json:path.endsWith('/user_settings')?{workspace_preferences_version:1,language:'en'}:[]})
    })
    await page.goto('http://127.0.0.1:4176/')
    await page.getByRole('heading',{name:'Sign in to FOCUS'}).waitFor()
    await page.locator('input[type=email]').fill(account.email)
    await page.locator('input[type=password]').fill('wrong-password')
    await page.getByRole('button',{name:'Sign in',exact:true}).click()
    await page.getByText('The email or password is incorrect.').waitFor()
    await page.locator('input[type=password]').fill('fixture-password')
    await page.getByRole('button',{name:'Sign in',exact:true}).click()
    await page.getByRole('button',{name:'Choose activity'}).waitFor()
    await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Plan'}).click()
    await page.locator('.goal-manager').waitFor()
    await page.reload()
    await page.getByRole('navigation',{name:'Main navigation'}).waitFor()
    assert.equal(attempts,2)
    assert.deepEqual(errors,[])
    console.log('PASS mobile sign-in validation, sign-in, navigation and session restoration using isolated responses in '+engine.name())
  } finally { await browser.close() }
}
