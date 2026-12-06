/**
 * A2UI Component Registry
 *
 * Maps A2UI component type names to React component implementations.
 */

import React from 'react';
import type { ComponentType as A2UIComponentType, DataModel } from '../a2ui/types';

// Standard components
import { A2UIText } from './standard/Text';
import { A2UIRow } from './standard/Row';
import { A2UIColumn } from './standard/Column';
import { A2UICard } from './standard/Card';
import { A2UIButton } from './standard/Button';
import { Divider } from './standard/Divider';
import { A2UIList } from './standard/List';
import { A2UITabs } from './standard/Tabs';
import { A2UIImage } from './standard/Image';
import { A2UIIcon } from './standard/Icon';
import { A2UIVideo } from './standard/Video';
import { A2UIAudioPlayer } from './standard/AudioPlayer';
import { A2UIModal } from './standard/Modal';
import { A2UICheckBox } from './standard/CheckBox';
import { A2UITextField } from './standard/TextField';
import { A2UIDateTimeInput } from './standard/DateTimeInput';
import { A2UIMultipleChoice } from './standard/MultipleChoice';
import { A2UISlider } from './standard/Slider';

// Financial widgets (lazy-loaded so Fortune routes never download Financial widgets)
const PriceChart = React.lazy(() => import('./widgets/PriceChart').then((m) => ({ default: m.PriceChart })));
const KpiCard = React.lazy(() => import('./widgets/KpiCard').then((m) => ({ default: m.KpiCard })));
const DataTable = React.lazy(() => import('./widgets/DataTable').then((m) => ({ default: m.DataTable })));
const NewsTimeline = React.lazy(() => import('./widgets/NewsTimeline').then((m) => ({ default: m.NewsTimeline })));
const CorrelationMatrix = React.lazy(() => import('./widgets/CorrelationMatrix').then((m) => ({ default: m.CorrelationMatrix })));
const ExplainMovePanel = React.lazy(() => import('./widgets/ExplainMovePanel').then((m) => ({ default: m.ExplainMovePanel })));
const PeerComparePanel = React.lazy(() => import('./widgets/PeerComparePanel').then((m) => ({ default: m.PeerComparePanel })));
const ErrorPanel = React.lazy(() => import('./widgets/ErrorPanel').then((m) => ({ default: m.ErrorPanel })));
const MetricChart = React.lazy(() => import('./widgets/MetricChart').then((m) => ({ default: m.MetricChart })));

// Ming Engine fortune widgets (lazy-loaded so Agent-to-UI never downloads Fortune widgets)
const FourPillarsCard = React.lazy(() => import('./widgets/FourPillarsCard').then((m) => ({ default: m.FourPillarsCard })));
const ElementBalanceRadar = React.lazy(() => import('./widgets/ElementBalanceRadar').then((m) => ({ default: m.ElementBalanceRadar })));
const ElementBalanceStacked = React.lazy(() => import('./widgets/ElementBalanceStacked').then((m) => ({ default: m.ElementBalanceStacked })));
const InteractionGraph = React.lazy(() => import('./widgets/InteractionGraph').then((m) => ({ default: m.InteractionGraph })));
const TenGodsTable = React.lazy(() => import('./widgets/TenGodsTable').then((m) => ({ default: m.TenGodsTable })));
const LifeTimeline = React.lazy(() => import('./widgets/LifeTimeline').then((m) => ({ default: m.LifeTimeline })));
const ClassicalReferenceCard = React.lazy(() => import('./widgets/ClassicalReferenceCard').then((m) => ({ default: m.ClassicalReferenceCard })));
const FortuneReadingPanel = React.lazy(() => import('./widgets/FortuneReadingPanel').then((m) => ({ default: m.FortuneReadingPanel })));
const InsightAccordion = React.lazy(() => import('./widgets/InsightAccordion').then((m) => ({ default: m.InsightAccordion })));
const DisclaimerBanner = React.lazy(() => import('./widgets/DisclaimerBanner').then((m) => ({ default: m.DisclaimerBanner })));
const AgentTraceSidebar = React.lazy(() => import('./widgets/AgentTraceSidebar').then((m) => ({ default: m.AgentTraceSidebar })));
const SpookyAccuracyCard = React.lazy(() => import('./widgets/SpookyAccuracyCard').then((m) => ({ default: m.SpookyAccuracyCard })));
const PipelineDag = React.lazy(() => import('./widgets/PipelineDag').then((m) => ({ default: m.PipelineDag })));
const CitationViewer = React.lazy(() => import('./widgets/CitationViewer').then((m) => ({ default: m.CitationViewer })));

/**
 * Common props passed to all A2UI component implementations.
 */
export interface A2UIRendererProps {
    /** Unique component ID */
    componentId: string;
    /** The component's raw props from A2UI */
    props: Record<string, unknown>;
    /** Data model for resolving bound values */
    dataModel: DataModel;
    /** Map of all components in the surface */
    components: Map<string, A2UIComponentType>;
    /** Callback for user actions */
    onAction: (actionName: string, context: Record<string, unknown>) => void;
    /** Render a child component by ID */
    renderChild: (childId: string) => React.ReactNode;
}

/**
 * Component registry mapping type names to React components.
 */
export const componentRegistry: Record<
    string,
    React.ComponentType<A2UIRendererProps>
> = {
    // Standard A2UI components
    Text: A2UIText,
    Row: A2UIRow,
    Column: A2UIColumn,
    Card: A2UICard,
    Button: A2UIButton,
    Divider,
    List: A2UIList,
    Tabs: A2UITabs,
    Image: A2UIImage,
    Icon: A2UIIcon,
    Video: A2UIVideo,
    AudioPlayer: A2UIAudioPlayer,
    Modal: A2UIModal,
    CheckBox: A2UICheckBox,
    TextField: A2UITextField,
    DateTimeInput: A2UIDateTimeInput,
    MultipleChoice: A2UIMultipleChoice,
    Slider: A2UISlider,

    // Custom financial widgets
    PriceChart,
    KpiCard,
    DataTable,
    NewsTimeline,
    CorrelationMatrix,
    ExplainMovePanel,
    PeerComparePanel,
    ErrorPanel,
    MetricChart,

    // Ming Engine fortune widgets
    FourPillarsCard,
    ElementBalanceRadar,
    ElementBalanceStacked,
    InteractionGraph,
    TenGodsTable,
    LifeTimeline,
    ClassicalReferenceCard,
    FortuneReadingPanel,
    InsightAccordion,
    DisclaimerBanner,
    AgentTraceSidebar,
    SpookyAccuracyCard,
    PipelineDag,
    CitationViewer,
};


/**
 * Extract component type and props from an A2UI component definition.
 */
export function extractComponent(
    componentDef: A2UIComponentType
): { type: string; props: Record<string, unknown> } | null {
    // componentDef is an object like { Text: { text: {...} } }
    const entries = Object.entries(componentDef as Record<string, unknown>);

    if (entries.length !== 1) {
        console.warn('A2UI component must have exactly one type key:', componentDef);
        return null;
    }

    const [type, props] = entries[0];
    return {
        type,
        props: props as Record<string, unknown>,
    };
}

/**
 * Resolve a component from the registry.
 */
export function resolveComponent(
    typeName: string
): React.ComponentType<A2UIRendererProps> | null {
    const Component = componentRegistry[typeName];

    if (!Component) {
        console.warn(`Unknown A2UI component type: ${typeName}`);
        return null;
    }

    return Component;
}

/**
 * Check if a component type is registered.
 */
export function isRegistered(typeName: string): boolean {
    return typeName in componentRegistry;
}

/**
 * Get all registered component type names.
 */
export function getRegisteredTypes(): string[] {
    return Object.keys(componentRegistry);
}
