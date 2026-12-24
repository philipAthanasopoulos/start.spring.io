import './styles/app.scss'

import React, { StrictMode } from 'react'
import { ToastContainer } from 'react-toastify'
import { createRoot } from 'react-dom/client'
import { HashRouter, Route, Routes } from 'react-router'
import Close from './components/common/form/Close'
import { AppProvider } from './components/reducer/App'
import { InitializrProvider } from './components/reducer/Initializr'
import Application from './components/Application'
import Navbar from './components/common/Navigation/Navbar'
import Homepage from './components/common/homepage/homepage'

console.disableYellowBox = true
createRoot(document.getElementById('app')).render(
  <StrictMode>
    <HashRouter>
      <AppProvider>
        <InitializrProvider>
          <ToastContainer
            closeButton={<Close />}
            position='top-center'
            hideProgressBar
          />
          <Routes>
            <Route
              path='/app'
              element={
                <div style={{ display: 'flex' }}>
                  <Navbar />
                  <Application />
                </div>
              }
            />
            <Route path='/' element={<Homepage />} />
          </Routes>
        </InitializrProvider>
      </AppProvider>
    </HashRouter>
  </StrictMode>
)
