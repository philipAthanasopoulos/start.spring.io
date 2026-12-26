import { LuCircleSlash } from 'react-icons/lu'
import {
  SiBootstrap,
  SiReact,
  SiTailwindcss,
  SiThymeleaf,
  SiVuedotjs,
} from 'react-icons/si'

import bootstrap from './bootstrap.json'
import tailwind from './tailwind.json'
import { defaultPalette, minColors } from './palette'

// The keys are those of the API.
export const frontends = [
  { key: 'NONE', text: 'None', Icon: LuCircleSlash },
  {
    key: 'THYMELEAF',
    text: 'Thymeleaf & htmx',
    Icon: SiThymeleaf,
    color: '#258d3b',
  },
  { key: 'REACT', text: 'React', Icon: SiReact, color: '#0d9ec2' },
  { key: 'VUE', text: 'Vue', Icon: SiVuedotjs, color: '#2f9e6b' },
]

// The class names are the ones that the API writes in the pages, and the
// stylesheets for the preview are in static/.
export const cssLibraries = [
  {
    key: 'TAILWIND',
    text: 'Tailwind',
    Icon: SiTailwindcss,
    color: '#0b9cc0',
    css: tailwind,
    sheets: ['/preview/tailwind.css'],
  },
  {
    key: 'BOOTSTRAP',
    text: 'Bootstrap',
    Icon: SiBootstrap,
    color: '#7952b3',
    css: bootstrap,
    sheets: ['/preview/bootstrap.css', '/preview/bootstrap-app.css'],
  },
]

export const hasPages = ({ generateFrontendController }) =>
  !!generateFrontendController

// The choice is kept while no entity has pages, but not used. Pages that were
// saved before there was a choice are those of Thymeleaf.
export const getFrontend = ({
  domainClassDescriptions: entities = [],
  frontend = 'NONE',
}) => {
  if (entities.length === 0) return frontend
  if (!entities.some(hasPages)) return 'NONE'
  return frontend === 'NONE' ? 'THYMELEAF' : frontend
}

export const isInBrowser = values =>
  ['REACT', 'VUE'].includes(getFrontend(values))

// Pages in the browser get their records from the REST controller.
export const needsRest = (entity, values) =>
  hasPages(entity) && isInBrowser(values)

export const hasRest = (entity, values) =>
  !!entity.generateRestController || needsRest(entity, values)

export const getCssLibrary = ({ cssLibrary }) =>
  cssLibraries.find(({ key }) => key === cssLibrary) || cssLibraries[0]

export const getPalette = ({ palette = [] }) =>
  palette.length >= minColors ? palette : defaultPalette

// What the API gets to know about the pages
export const toRequest = values =>
  getFrontend(values) === 'NONE'
    ? {}
    : {
        frontend: getFrontend(values),
        cssLibrary: getCssLibrary(values).key,
        palette: getPalette(values),
        logo: values.logo || undefined,
      }
