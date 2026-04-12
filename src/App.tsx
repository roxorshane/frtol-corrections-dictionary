import { useState, useEffect } from 'react'
import type { Prompt } from './types'
import promptsData from './data/prompts.json'
import CategoryList from './components/CategoryList'
import CaptureSession from './components/CaptureSession'
import { loadCorrections } from './lib/corrections'

const allPrompts = promptsData as Prompt[]

const categories = Array.from(
  allPrompts.reduce<Map<string, Prompt[]>>((map, p) => {
    if (!map.has(p.category)) map.set(p.category, [])
    map.get(p.category)!.push(p)
    return map
  }, new Map()),
) as [string, Prompt[]][]

export default function App() {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [sessionCaptures, setSessionCaptures] = useState<Record<string, number>>({})

  useEffect(() => { void loadCorrections() }, [])

  const handleSampleSaved = (category: string) => {
    setSessionCaptures((prev) => ({ ...prev, [category]: (prev[category] ?? 0) + 1 }))
  }

  if (selectedCategory !== null) {
    const categoryPrompts = categories.find(([cat]) => cat === selectedCategory)?.[1] ?? allPrompts;
    return (
      <CaptureSession
        category={selectedCategory}
        prompts={categoryPrompts}
        onSampleSaved={() => handleSampleSaved(selectedCategory)}
        onBack={() => setSelectedCategory(null)}
      />
    )
  }

  return (
    <CategoryList
      categories={[...categories, ['All Prompts', allPrompts]]}
      sessionCaptures={sessionCaptures}
      onSelectCategory={setSelectedCategory}
    />
  )
}
