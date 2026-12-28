from playwright.sync_api import sync_playwright
from pathlib import Path
import os
# Run against a local test-only fixture; no production accounts or rooms.
P=Path(os.environ.get('FLIGHT_SCREENSHOTS','/tmp/flight-preview'))
P.mkdir(parents=True,exist_ok=True)
BASE=os.environ.get('FLIGHT_TEST_URL','http://127.0.0.1:18092/')
CHROMIUM=os.environ.get('FLIGHT_CHROMIUM')

with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=CHROMIUM,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 errors=[]
 def new_player(name,width=1440,height=1000):
  page=browser.new_page(viewport={'width':width,'height':height})
  page.on('pageerror',lambda exc:errors.append(str(exc)))
  page.goto(BASE)
  if name=='Wei':page.screenshot(path=P/'desktop-gate.png')
  page.locator('#nickname').fill(name)
  page.get_by_role('button',name='进入飞行俱乐部').click()
  page.get_by_text('创建航程').wait_for()
  return page
 page=new_player('Wei')
 page.screenshot(path=P/'desktop-lobby.png')
 page.get_by_role('button',name='立即练习').click()
 page.get_by_role('button',name='掷骰子').wait_for(timeout=10000)
 page.wait_for_timeout(300)
 page.screenshot(path=P/'desktop-game.png',full_page=True)
 page.get_by_role('button',name='掷骰子').click()
 page.locator('.move-button').first.wait_for()
 page.locator('.move-button').first.hover()
 assert page.locator('.preview-route line').count()>0
 page.wait_for_timeout(450)
 page.screenshot(path=P/'desktop-action.png',full_page=True)
 page.locator('[data-plane="0-0"]').click()
 page.get_by_role('button',name='掷骰子').wait_for()
 page.wait_for_timeout(600)
 page.set_viewport_size({'width':390,'height':844})
 page.screenshot(path=P/'mobile-game.png',full_page=True)
 assert page.evaluate('document.documentElement.scrollWidth-innerWidth')==0
 assert page.get_by_role('button',name='掷骰子').bounding_box()['y']+page.get_by_role('button',name='掷骰子').bounding_box()['height']<=844
 page.get_by_role('button',name='离开',exact=True).click()
 page.get_by_text('创建航程').wait_for()
 # All eight seats have a separate dock; join replaces AI rather than refusing a friend.
 page.set_viewport_size({'width':1440,'height':1000})
 page.locator('#max-players').select_option('8')
 page.locator('#planes').select_option('6')
 page.locator('#ai').select_option('7')
 page.locator('#room-name').fill('八人飞行俱乐部')
 page.get_by_role('button',name='创建房间').click()
 page.locator('.seats li').nth(7).wait_for()
 assert page.locator('.plane').count()==48
 page.screenshot(path=P/'eight-player.png',full_page=True)
 code=page.locator('.code-button strong').inner_text()
 guest=new_player('好友',390,844)
 guest.locator('input[aria-label="房间码"]').fill(code)
 guest.get_by_role('button',name='加入',exact=True).click()
 guest.locator('.mission-name h1').wait_for(); assert '八人飞行俱乐部' in guest.locator('.mission-name h1').inner_text()
 page.get_by_text('好友',exact=True).wait_for()
 assert guest.locator('.plane').count()==48
 guest.get_by_role('button',name='👏 漂亮！').click()
 page.locator('.reaction-bubble').get_by_text('👏 漂亮！',exact=False).wait_for()
 page.get_by_role('button',name='开始航程').click()
 guest.get_by_text('Wei 的回合').wait_for()
 page.get_by_role('button',name='掷骰子').click()
 page.locator('.move-button').first.wait_for()
 page.locator('.move-button').first.click()
 page.get_by_role('button',name='掷骰子').wait_for()
 page.get_by_role('button',name='掷骰子').click()
 page.wait_for_timeout(150)
 # Only one plane can move for die=2; server auto-moves and hands control to seat 1 (AI or guest).
 # Refresh the guest while the game is running; the registered seat must survive.
 guest.reload()
 guest.locator('.mission-name h1').wait_for(); assert '八人飞行俱乐部' in guest.locator('.mission-name h1').inner_text()
 assert guest.locator('.tag.me').count()==1
 assert guest.evaluate('document.documentElement.scrollWidth-innerWidth')==0
 assert not errors, errors
 print('E2E PASS: actual production assets, nickname, one-click AI, hover path, board click, continued turn, mobile roll in viewport, 8×6 board, human replaces AI, WS updates, refresh/resume; no page errors')
 browser.close()
