import { motion, useScroll, useSpring } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Ask } from './sections/Ask'
import { Hero } from './sections/Hero'
import { Download, Features, Footer, Marquee, Nav, Stats, Steps, Styles } from './sections/Sections'
import './styles.css'

function ScrollProgress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 30 })
  return (
    <motion.div
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-[70] h-[2px] origin-left bg-gradient-to-r from-orange to-orange-2"
    />
  )
}

function Site() {
  return (
    <div className="grain relative">
      <ScrollProgress />
      <Nav />
      <main>
        <Hero />
        <Marquee />
        <Steps />
        <Styles />
        <Ask />
        <Features />
        <Stats />
        <Download />
      </main>
      <Footer />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Site />
  </StrictMode>
)
