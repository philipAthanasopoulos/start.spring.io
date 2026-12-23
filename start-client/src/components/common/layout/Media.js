import React from 'react'
import { BsGithub, BsLinkedin } from 'react-icons/bs'

import ThemeButton from './ThemeButton'

function Media() {
  const size = 24
  return (
    <div className='media-container'>
      <a href='https://github.com/philipAthanasopoulos/initializr'>
        <BsGithub size={size} />
      </a>
      <a
        href='https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fbootcrane.dev'
        target='_blank'
        rel='noopener noreferrer'
      >
        <BsLinkedin size={size} />
      </a>
      <ThemeButton />
    </div>
  )
}

export default Media
