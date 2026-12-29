'use client'

import { AdminPage } from '@/components/admin'
import { SegmentedTabs } from '@/components/ui'
import { useUrlParams } from '@/hooks/useUrlParams'
import { SteamLookup } from './components/SteamLookup'
import { TitleIdSearch } from './components/TitleIdSearch'

const TABS = [
  { id: 'game', label: 'One game' },
  { id: 'steam', label: 'Steam list' },
] as const

export default function AdminTitleIdToolsClientPage() {
  const { params, changeParams } = useUrlParams()
  const tab = params.get('tab') === 'steam' ? 'steam' : 'game'

  return (
    <AdminPage
      title="Title ID tools"
      actions={
        <SegmentedTabs
          tabs={TABS}
          activeTab={tab}
          onTabChange={(next) =>
            changeParams((nextParams) => {
              if (next === 'steam') nextParams.set('tab', next)
              else nextParams.delete('tab')
            })
          }
        />
      }
    >
      {tab === 'game' ? <TitleIdSearch /> : <SteamLookup />}
    </AdminPage>
  )
}
