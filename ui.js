import { spliceScreen, heirloomScreen } from './lab.js'
import { difficultyScreen, dailyScreen } from './difficulty-screen.js'
import { evolutionScreen } from './evolution-screen.js'
import { mutantMenu } from './mutant-art.js'
import { rect as r, cream, dark } from './ink.js'
import { battle } from './battle.js'
import { bound } from './panels.js'
import { title } from './title.js'
import { skins } from './skins.js'
import { garage, engine } from './armory.js'
import { radio, salvage, draft } from './stops.js'
import { book, ledger, records, journal, posters, directions } from './reference.js'
import { finals, options, pauseMenu, confirmQuit, end } from './system-ui.js'

export function render(c, a) {
  c.imageSmoothingEnabled = false
  a.bounds = []
  switch (a.screen) {
    case 'title':
    case 'replace':
      title(c, a, bound)
      break
    case 'skins':
    case 'skinGrid':
      skins(c, a)
      break
    case 'finals':
      finals(c, a)
      break
    case 'difficulty':
      difficultyScreen(c, a)
      break
    case 'daily':
      dailyScreen(c, a)
      break
    case 'arm':
      garage(c, a)
      break
    case 'signal':
      radio(c, a)
      break
    case 'journal':
      journal(c, a)
      break
    case 'prize':
      salvage(c, a)
      break
    case 'splice':
      spliceScreen(c, a)
      break
    case 'evolve':
      evolutionScreen(c, a)
      break
    case 'heirloom':
    case 'vaultbook':
      heirloomScreen(c, a)
      break
    case 'mutant':
      mutantMenu(c, a)
      break
    case 'core':
      engine(c, a)
      break
    case 'book':
      book(c, a)
      break
    case 'records':
      if (a.tab >= 3) posters(c, a)
      else if (a.tab === 2) records(c, a)
      else ledger(c, a)
      break
    case 'options':
      options(c, a)
      break
    case 'controls':
      directions(c, a)
      break
    case 'draft':
      draft(c, a)
      break
    case 'pause':
      pauseMenu(c, a)
      break
    case 'confirm':
      confirmQuit(c, a)
      break
    case 'over':
      end(c, a)
      break
    case 'play':
      battle(c, a)
      break
  }
}
