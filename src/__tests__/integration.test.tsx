import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { IntroOverlay } from '../components/ui/IntroOverlay';
import { TopBar } from '../components/navigation/TopBar';
import { FloorInspectorPanel } from '../components/panels/FloorInspectorPanel';
import { ComponentInspectorPanel } from '../components/panels/ComponentInspectorPanel';
import { Fallback2DView } from '../components/fallback/Fallback2DView';
import { useWorldStore } from '../store/useWorldStore';

describe('WORLDPORT Interactive User Journey & UI Integration', () => {
  beforeEach(() => {
    useWorldStore.setState({
      experienceState: 'intro',
      selectedFloorIndex: null,
      selectedProjectId: null,
      selectedComponentId: null,
      towerCutaway: false,
      towerExplodedState: 'idle',
      projectExplodedState: 'idle',
      urlToast: null,
    });
  });

  it('transitions from Intro -> City -> Floor 1 Projects -> Project Deconstruction -> Launch URL -> Collapse -> 2D Fallback', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => ({ opener: null } as unknown as Window));

    render(
      <>
        <TopBar />
        <IntroOverlay />
        <FloorInspectorPanel />
        <ComponentInspectorPanel />
        <Fallback2DView />
      </>
    );

    // 1. Intro Screen visible -> Enter World -> zero project details leaked outside in City overview
    expect(screen.getByRole('heading', { name: 'WORLDPORT' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /enter world/i }));
    expect(useWorldStore.getState().experienceState).toBe('city');
    expect(screen.queryByRole('button', { name: /inspect & explode 3d/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /open project link/i })).toBeNull();

    // 2. Navigate to Floor 1 (Projects) via TopBar -> all 14 portfolio projects accessible inside tower
    fireEvent.click(screen.getByRole('button', { name: /^projects$/i }));
    expect(useWorldStore.getState().selectedFloorIndex).toBe(1);
    expect(useWorldStore.getState().towerCutaway).toBe(true);
    expect(screen.getByText('SWASTHYA CONNECT')).toBeTruthy();
    expect(screen.getByText('CURRENCY CONVERTER')).toBeTruthy();

    // 3. Inspect a 3D Project on GF via Project Directory -> smooth jump to GF + description, features & external link
    const inspectButtons = screen.getAllByRole('button', { name: /inspect & explode 3d/i });
    expect(inspectButtons).toHaveLength(14);
    fireEvent.click(inspectButtons[0]);
    expect(useWorldStore.getState().selectedProjectId).toBe('proj-worldport');
    expect(useWorldStore.getState().selectedFloorIndex).toBe(0);

    // Clicking About in TopBar (GF) surfaces GF's assigned projects inside Floor 0 too
    fireEvent.click(screen.getByRole('button', { name: /^about$/i }));
    expect(useWorldStore.getState().selectedFloorIndex).toBe(0);
    expect(screen.getByText('3D Project Objects on GF')).toBeTruthy();
    expect(screen.getByText("VENKAT'S DIGITAL ROOM")).toBeTruthy();

    // Return to inspect proj-worldport -> verify link, deconstruct, component launch & collapse
    fireEvent.click(screen.getAllByRole('button', { name: /inspect & explode 3d/i })[0]);
    expect(useWorldStore.getState().selectedProjectId).toBe('proj-worldport');

    fireEvent.click(screen.getByRole('button', { name: /open project link/i }));
    expect(openSpy).toHaveBeenCalledWith(
      'https://projects-tower.vercel.app/',
      '_blank',
      'noopener,noreferrer'
    );

    fireEvent.click(screen.getByRole('button', { name: /deconstruct object/i }));
    expect(useWorldStore.getState().projectExplodedState).toBe('expanding');

    // Simulate timeline completion -> select component -> launch external URL
    act(() => {
      useWorldStore.getState().setProjectExplodedState('expanded');
    });
    fireEvent.click(screen.getByText('Interactive 3D City Environment'));
    expect(useWorldStore.getState().selectedComponentId).toBe('wp-city');

    fireEvent.click(screen.getByRole('button', { name: /launch website/i }));
    expect(openSpy).toHaveBeenCalledWith(
      'https://projects-tower.vercel.app/',
      '_blank',
      'noopener,noreferrer'
    );

    // 4. Collapse object cleanly
    fireEvent.click(screen.getByRole('button', { name: /collapse object/i }));
    expect(useWorldStore.getState().projectExplodedState).toBe('collapsing');
    expect(useWorldStore.getState().selectedComponentId).toBeNull();

    // 5. Switch to Accessible 2D Fallback and verify portfolio parity
    fireEvent.click(screen.getByRole('button', { name: /2d view/i }));
    expect(useWorldStore.getState().experienceState).toBe('fallback_2d');
    expect(screen.getByText(/accessible portfolio index/i)).toBeTruthy();

    openSpy.mockRestore();
  });
});
