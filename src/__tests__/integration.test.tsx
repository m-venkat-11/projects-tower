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

    // 1. Intro Screen visible
    expect(screen.getByRole('heading', { name: 'WORLDPORT' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /enter world/i }));
    expect(useWorldStore.getState().experienceState).toBe('city');

    // 2. Navigate to Floor 1 (Projects) via TopBar
    fireEvent.click(screen.getByRole('button', { name: /^projects$/i }));
    expect(useWorldStore.getState().selectedFloorIndex).toBe(1);
    expect(useWorldStore.getState().towerCutaway).toBe(true);
    expect(screen.getByText('MedPulse Clinical Grid')).toBeTruthy();

    // 3. Inspect & Deconstruct a 3D Project
    const inspectButtons = screen.getAllByRole('button', { name: /inspect & explode 3d/i });
    fireEvent.click(inspectButtons[0]);
    expect(useWorldStore.getState().selectedProjectId).toBe('proj-medpulse-hospital');

    fireEvent.click(screen.getByRole('button', { name: /deconstruct object/i }));
    expect(useWorldStore.getState().projectExplodedState).toBe('expanding');

    // Simulate timeline completion -> select component -> launch external URL
    act(() => {
      useWorldStore.getState().setProjectExplodedState('expanded');
    });
    fireEvent.click(screen.getByText('Emergency Department'));
    expect(useWorldStore.getState().selectedComponentId).toBe('med-emergency');

    fireEvent.click(screen.getByRole('button', { name: /launch website/i }));
    expect(openSpy).toHaveBeenCalledWith(
      'https://react.dev/learn',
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
