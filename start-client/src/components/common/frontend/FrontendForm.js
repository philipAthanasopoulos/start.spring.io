import React, { useContext, useState } from 'react'
import get from 'lodash/get'
import { BiTrash } from 'react-icons/bi'
import { toast } from 'react-toastify'

import BoxOptions from '../form/BoxOptions'
import Control from '../builder/Control'
import PageCarousel from './PageCarousel'
import PageFrame from './PageFrame'
import PagePreview from './PagePreview'
import PaletteInput from './PaletteInput'
import Row from '../builder/Row'
import Upload from '../form/Upload'
import { AppContext } from '../../reducer/App'
import { InitializrContext } from '../../reducer/Initializr'
import { describe, getViews, toTitle } from './views'
import { exampleEntity, getNamedFields } from '../builder/mcpTools'
import {
  cssLibraries,
  frontends,
  getCssLibrary,
  getFrontend,
  getPalette,
  hasPages,
} from './frontend'
import { getTheme, writeTheme } from './palette'
import { isTooLarge, readLogo } from '../../utils/Images'

const notes = {
  NONE: 'Choose one to get these pages.',
  THYMELEAF:
    'Spring writes the pages, and htmx swaps them in without a reload.',
  REACT: 'An app of its own on top of your REST API, in the frontend folder.',
  VUE: 'An app of its own on top of your REST API, in the frontend folder.',
}

export default function FrontendForm() {
  const { values, dispatch } = useContext(InitializrContext)
  const { dispatch: dispatchApp } = useContext(AppContext)
  const [picked, setPicked] = useState('')
  const frontend = getFrontend(values)
  const { key: library, css, sheets } = getCssLibrary(values)
  const palette = getPalette(values)
  const logo = get(values, 'logo', '')

  const named = get(values, 'domainClassDescriptions', []).filter(
    entity => entity.className && getNamedFields(entity).length > 0
  )
  const chosen = named.filter(hasPages)
  const [shown = [exampleEntity]] = [chosen, named].filter(
    entities => entities.length > 0
  )
  const names = shown.map(({ className }) => className)
  const pages = shown.map(entity => describe(entity, values))
  const page = pages[Math.max(0, names.indexOf(picked))]

  const update = payload => dispatch({ type: 'UPDATE', payload })

  const uploadLogo = async file => {
    if (isTooLarge(file)) {
      toast.error(`${file.name} is larger than 500 KB.`)
      return
    }
    try {
      update({ logo: await readLogo(file) })
    } catch (error) {
      toast.error(`${file.name} is not a picture that can be read.`)
    }
  }

  return (
    <Control text='Frontend'>
      <div className='frontend'>
        <div>
          <Row isGroup id='frontend' text='Framework' note={notes[frontend]}>
            <BoxOptions
              labelledBy='frontend'
              options={frontends}
              selected={frontend}
              onChange={key =>
                dispatch({ type: 'SET_FRONTEND', payload: { frontend: key } })
              }
            />
          </Row>
          <Row isGroup id='css-library' text='CSS library'>
            <BoxOptions
              labelledBy='css-library'
              options={cssLibraries}
              selected={library}
              onChange={key => update({ cssLibrary: key })}
            />
          </Row>
          <Row isGroup id='logo' text='Logo'>
            <div className='upload-row'>
              {logo && (
                <span className='logo-box' style={{ background: palette[0] }}>
                  <img src={logo} alt='Your logo' />
                </span>
              )}
              <Upload
                id='upload-logo'
                label='Logo file'
                accept='image/png,image/svg+xml,image/jpeg,image/webp'
                onFile={uploadLogo}
              >
                {logo ? 'Replace' : 'Upload logo'}
              </Upload>
              {logo && (
                <button
                  type='button'
                  className='icon-button'
                  aria-label='Remove the logo'
                  onClick={() => update({ logo: '' })}
                >
                  <BiTrash />
                </button>
              )}
            </div>
          </Row>
          <Row isGroup id='palette' text='Palette'>
            <PaletteInput
              palette={palette}
              onChange={colors => update({ palette: colors })}
            />
          </Row>
        </div>
        <div className='frontend-pages'>
          <PageCarousel
            views={getViews(page)}
            renderPage={view => (
              <PageFrame
                sheets={sheets}
                theme={writeTheme(palette)}
                isDark={getTheme(palette).isDark}
                body={css.body}
              >
                <PagePreview
                  view={view}
                  css={css}
                  name={toTitle(get(values, 'meta.name'))}
                  text={get(values, 'meta.description')}
                  logo={logo}
                  page={page}
                  pages={pages}
                />
              </PageFrame>
            )}
          >
            {shown.length > 1 && (
              <select
                aria-label='Entity'
                value={names.includes(picked) ? picked : names[0]}
                onChange={event => setPicked(event.target.value)}
              >
                {names.map(name => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            )}
          </PageCarousel>
          {named.length === 0 && (
            <p className='page-note'>
              Book is only an example, until you add your own{' '}
              <button
                type='button'
                className='text-link'
                onClick={() =>
                  dispatchApp({ type: 'SET_TAB', payload: 'entities' })
                }
              >
                entities
              </button>
              .
            </p>
          )}
        </div>
      </div>
    </Control>
  )
}
