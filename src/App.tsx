import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DatabaseProvider } from '@ui/context/DatabaseContext';
import { AppShell } from '@ui/layout/AppShell';
import { CharacterSheetPage } from '@ui/pages/CharacterSheetPage';
import { CharactersPage } from '@ui/pages/CharactersPage';
import { CombatPage } from '@ui/pages/CombatPage';
import { CompendiumPage } from '@ui/pages/CompendiumPage';
import { CreatorPage } from '@ui/pages/CreatorPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<AppShell />}>
        <Route index element={<CharactersPage />} />
        <Route path="character/:id" element={<CharacterSheetPage />} />
        <Route path="creator" element={<CreatorPage />} />
        <Route path="compendium" element={<CompendiumPage />} />
        <Route path="combat" element={<CombatPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <DatabaseProvider>
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </DatabaseProvider>
  );
}
