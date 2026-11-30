import { PropsWithChildren } from 'react'

import { AppProvider } from './store/AppContext'

import './app.scss'
import './glass.scss'

function App({ children }: PropsWithChildren<any>) {
  return <AppProvider>{children}</AppProvider>
}

export default App
