import { copyFile, constants } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
for (const [source, destination] of [
  ['app/project.config.example.json', 'app/project.config.json'],
  ['server/.env.example', 'server/.env.local']
]) {
  try {
    await copyFile(resolve(root, source), resolve(root, destination), constants.COPYFILE_EXCL)
    console.log('Created ' + destination + ' — fill in your own local configuration.')
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    console.log('Kept existing ' + destination)
  }
}
