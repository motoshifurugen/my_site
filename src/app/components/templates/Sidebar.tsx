import React from 'react'
import ProfileCard from '../molecules/ProfileCard'

export interface SidebarProps {
  SidebarComponents: React.ReactNode[]
}

const Sidebar: React.FC<SidebarProps> = ({ SidebarComponents }) => {
  return (
    <aside className="hidden lg:block">
      <ProfileCard />
      <div className="w-full">
        {SidebarComponents.map((SidebarComponent) => SidebarComponent)}
      </div>
    </aside>
  )
}

export default Sidebar
