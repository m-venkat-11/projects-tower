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
    expect(screen.queryByRole('button', { name: /view project in 3d/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /open project link/i })).toBeNull();

    // 2. Navigate to Floor 1 (Projects) via TopBar -> all 15 portfolio projects accessible inside tower
    fireEvent.click(screen.getByRole('button', { name: /^projects$/i }));
    expect(useWorldStore.getState().selectedFloorIndex).toBe(1);
    expect(useWorldStore.getState().towerCutaway).toBe(true);
    expect(screen.getByText('SWASTHYA CONNECT')).toBeTruthy();
    expect(screen.getByText('JAVADESK')).toBeTruthy();
    expect(screen.getByText('CURRENCY CONVERTER')).toBeTruthy();

    // 3. Inspect first 3D Project on F1 (GylphPad) via Project Directory -> focus_object on F1 + description & external link
    const inspectButtons = screen.getAllByRole('button', { name: /view project in 3d/i });
    expect(inspectButtons).toHaveLength(15);
    fireEvent.click(inspectButtons[0]);
    expect(useWorldStore.getState().selectedProjectId).toBe('proj-gylphpad');
    expect(useWorldStore.getState().selectedFloorIndex).toBe(1);

    // Clicking About in TopBar switches to GF (About Me) displaying real M.Venkat profile without project clutter
    fireEvent.click(screen.getByRole('button', { name: /^about$/i }));
    expect(useWorldStore.getState().selectedFloorIndex).toBe(0);
    expect(screen.getByText('M.Venkat')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /view project in 3d/i })).toBeNull();

    // Return to Projects -> inspect proj-gylphpad -> verify 3D Assembly Modules absent, link launches cleanly
    fireEvent.click(screen.getByRole('button', { name: /^projects$/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /view project in 3d/i })[0]);
    expect(useWorldStore.getState().selectedProjectId).toBe('proj-gylphpad');
    expect(screen.queryByText(/3d assembly modules/i)).toBeNull();
    expect(screen.getByText(/transforms a smartphone into a wireless touchpad/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /open project link/i }));
    expect(openSpy).toHaveBeenCalledWith(
      'https://smart-controller.vercel.app/',
      '_blank',
      'noopener,noreferrer'
    );

    fireEvent.click(screen.getByRole('button', { name: /deconstruct object/i }));
    expect(useWorldStore.getState().projectExplodedState).toBe('expanding');

    act(() => {
      useWorldStore.getState().setProjectExplodedState('expanded');
    });

    // 4. Collapse object cleanly
    fireEvent.click(screen.getByRole('button', { name: /collapse object/i }));
    expect(useWorldStore.getState().projectExplodedState).toBe('collapsing');
    expect(useWorldStore.getState().selectedComponentId).toBeNull();

    // 5. Switch between Daylight / Golden / Blue Hour / Night & verify ULTRA / BALANCED / LITE quality presets
    expect(screen.getByLabelText(/rendering quality preset/i)).toBeTruthy();
    expect(useWorldStore.getState().settings.qualityPreset).toBe('ULTRA');
    fireEvent.click(screen.getByRole('button', { name: /^balanced$/i }));
    expect(useWorldStore.getState().settings.qualityPreset).toBe('BALANCED');
    fireEvent.click(screen.getByRole('button', { name: /^lite$/i }));
    expect(useWorldStore.getState().settings.qualityPreset).toBe('LITE');
    fireEvent.click(screen.getByRole('button', { name: /^ultra$/i }));
    expect(useWorldStore.getState().settings.qualityPreset).toBe('ULTRA');

    fireEvent.click(screen.getByRole('button', { name: /^daylight$/i }));
    expect(useWorldStore.getState().settings.timeOfDay).toBe('daylight');
    fireEvent.click(screen.getByRole('button', { name: /^blue hour$/i }));
    expect(useWorldStore.getState().settings.timeOfDay).toBe('blue_hour');
    fireEvent.click(screen.getByRole('button', { name: /^night$/i }));
    expect(useWorldStore.getState().settings.timeOfDay).toBe('twilight');
    fireEvent.click(screen.getByRole('button', { name: /^golden$/i }));
    expect(useWorldStore.getState().settings.timeOfDay).toBe('golden_hour');

    // 6. Switch to Accessible 2D Apple Dashboard and verify About Me + Projects + Quick Look + clean exit
    fireEvent.click(screen.getByRole('button', { name: /2d view/i }));
    expect(useWorldStore.getState().experienceState).toBe('fallback_2d');
    expect(screen.getByText(/accessible portfolio index/i)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'M.Venkat' })).toBeTruthy();
    expect(screen.getAllByText('mvenkatm366@gmail.com').length).toBeGreaterThan(0);

    // Domain filtering narrows cleanly across the 15 real projects (including JavaDesk in Dev Labs)
    fireEvent.click(screen.getByRole('tab', { name: /dev labs/i }));
    expect(screen.getByText('JAVADESK')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /WORLDPORT — View details/i })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /ai & commerce/i }));
    expect(screen.getByText('MERIDIAN BRIEF')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /WORLDPORT — View details/i })).toBeNull();

    // Clicking a card opens Apple Quick Look sheet with Visit Project CTA
    fireEvent.click(screen.getByRole('button', { name: /MERIDIAN BRIEF — View details/i }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /visit project/i }));
    expect(openSpy).toHaveBeenCalledWith(
      'https://civix-liart.vercel.app/topic/geopolitics',
      '_blank',
      'noopener,noreferrer'
    );
    fireEvent.click(screen.getByRole('button', { name: /close project details/i }));
    expect(screen.queryByRole('dialog')).toBeNull();

    // Segmented top bar isolates About Me cleanly
    fireEvent.click(screen.getByRole('button', { name: /^about me$/i }));
    expect(screen.getByText(/vision & direction/i)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /^projects/i })).toBeNull();

    // Return smoothly from 2D Dashboard back to 3D World
    fireEvent.click(screen.getByRole('button', { name: /3d world/i }));
    expect(useWorldStore.getState().experienceState).toBe('city');

    openSpy.mockRestore();
  });
});
