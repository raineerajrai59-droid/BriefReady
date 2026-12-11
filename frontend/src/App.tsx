import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ToastContainer } from './components/ToastContainer';
import { DashboardView } from './features/dashboard/DashboardView';
import { NewProjectView } from './features/projects/NewProjectView';
import { MyProjectsView } from './features/projects/MyProjectsView';
import { RequirementAnalysisView } from './features/analysis/RequirementAnalysisView';
import { FeatureDiscoveryView } from './features/discovery/FeatureDiscoveryView';
import { ProjectSummaryView } from './features/discovery/ProjectSummaryView';
import { SettingsView } from './features/settings/SettingsView';
import { MAX_CHARS, useBriefReadyWorkspace } from './hooks/useBriefReadyWorkspace';

export default function App() {
  const ws = useBriefReadyWorkspace();

  return (
    <div className="flex min-h-screen bg-[#F6F7FB] text-[#20243A]">
      {/* Persistent App Navigation Sidebar */}
      <Sidebar
        activePage={ws.activePage}
        onNavigate={ws.navigateTo}
        mobileOpen={ws.mobileMenuOpen}
        onCloseMobile={() => ws.setMobileMenuOpen(false)}
        hasAnalysis={Boolean(ws.analysis)}
        selectedFeaturesCount={ws.selectedFeatureIds.length + ws.customFeatures.length}
        savedProjectsCount={ws.savedProjects.length}
      />

      {/* Right Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activePage={ws.activePage}
          projectName={ws.projectName || (ws.analysis ? ws.archetypeLabel : '')}
          completenessPercent={ws.completeness ? ws.completeness.overall_percent : null}
          health={ws.health}
          onOpenMobileMenu={() => ws.setMobileMenuOpen(true)}
          onCreateNewProject={ws.startNewProject}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {ws.activePage === 'dashboard' && (
            <DashboardView
              projectName={ws.projectName}
              analysis={ws.analysis}
              completeness={ws.completeness}
              clarificationStats={ws.clarificationStats}
              selectedFeaturesCount={ws.selectedFeatureIds.length + ws.customFeatures.length}
              archetypeLabel={ws.archetypeLabel}
              savedProjects={ws.savedProjects}
              onCreateNewProject={ws.startNewProject}
              onNavigate={ws.navigateTo}
              onLaunchExample={ws.launchExample}
              onLoadSavedProject={(id) => void ws.handleLoadSavedProject(id)}
            />
          )}

          {ws.activePage === 'new_project' && (
            <NewProjectView
              projectName={ws.projectName}
              onChangeProjectName={ws.setProjectName}
              requestText={ws.requestText}
              onChangeRequestText={ws.setRequestText}
              projectTypeHint={ws.projectTypeHint}
              onChangeProjectTypeHint={ws.setProjectTypeHint}
              maxChars={MAX_CHARS}
              loading={ws.loading}
              error={ws.error}
              health={ws.health}
              onAnalyse={() => void ws.runAnalysis()}
            />
          )}

          {ws.activePage === 'my_projects' && (
            <MyProjectsView
              savedProjects={ws.savedProjects}
              onCreateNewProject={ws.startNewProject}
              onLoadProject={(id) => void ws.handleLoadSavedProject(id)}
              onDeleteProject={ws.handleDeleteSavedProject}
            />
          )}

          {ws.activePage === 'requirement_analysis' && (
            <RequirementAnalysisView
              projectName={ws.projectName}
              onChangeProjectName={ws.setProjectName}
              requestText={ws.requestText}
              onChangeRequestText={ws.setRequestText}
              projectTypeHint={ws.projectTypeHint}
              onChangeProjectTypeHint={ws.setProjectTypeHint}
              maxChars={MAX_CHARS}
              loading={ws.loading}
              error={ws.error}
              health={ws.health}
              analysis={ws.analysis}
              clarificationStats={ws.clarificationStats}
              activeSubTab={ws.analysisSubTab}
              onChangeSubTab={ws.setAnalysisSubTab}
              selectedFindingId={ws.selectedFindingId}
              onSelectFinding={ws.setSelectedFindingId}
              onAnalyse={() => void ws.runAnalysis()}
              onUpdateFinding={ws.handleUpdateFinding}
              onSaveQuestionAnswer={ws.handleSaveQuestionAnswer}
              onReopenQuestion={ws.handleReopenQuestion}
              onEditQuestion={ws.handleEditQuestion}
              onDeleteQuestion={ws.handleDeleteQuestion}
              onMoveQuestion={ws.handleMoveQuestion}
              onAddQuestion={ws.handleAddQuestion}
              onGenerateFinalBrief={() => void ws.handleGenerateFinalBrief()}
              generatingBrief={ws.generatingBrief}
              briefGenError={ws.briefGenError}
              finalBriefGenerated={ws.finalBriefGenerated}
              onEditBriefSection={ws.handleEditBriefSection}
              onResetBriefSection={ws.handleResetBriefSection}
              onToggleDeliverable={ws.handleToggleDeliverable}
              onUpdateDeliverable={ws.handleUpdateDeliverable}
              onRemoveOptionalDeliverable={ws.handleRemoveOptionalDeliverable}
              onAddDeliverable={ws.handleAddDeliverable}
              featureNameById={ws.featureNameById}
              suggestedFeatures={ws.suggestedFeatures}
              onGoToFeatureLibrary={() => ws.navigateTo('feature_library')}
            />
          )}

          {ws.activePage === 'feature_library' && (
            <FeatureDiscoveryView
              archetypeId={ws.archetypeId}
              archetypeLabel={ws.archetypeLabel}
              archetypes={ws.catalog?.archetypes ?? []}
              onChangeArchetype={ws.handleChangeArchetype}
              catalog={ws.catalog}
              catalogLoading={ws.catalogLoading}
              selectedFeatureIds={ws.selectedFeatureIds}
              customFeatures={ws.customFeatures}
              recommendations={ws.recommendations}
              missingDependencies={ws.missingDependencies}
              incompatibilities={ws.incompatibilities}
              completeness={ws.completeness}
              recommendLoading={ws.recommendLoading}
              onToggleFeature={ws.handleToggleFeature}
              onAddFeaturesBulk={ws.handleAddFeaturesBulk}
              onClearSelections={ws.handleClearSelections}
              onUndoSelection={ws.handleUndoSelection}
              canUndo={ws.selectionHistory.length > 0}
              onDismissRecommendation={ws.handleDismissRecommendation}
              onAddCustomFeature={ws.handleAddCustomFeature}
              onRemoveCustomFeature={ws.handleRemoveCustomFeature}
              onContinueToSummary={() => ws.navigateTo('saved_requirements')}
            />
          )}

          {ws.activePage === 'saved_requirements' && (
            <ProjectSummaryView
              projectName={ws.projectName}
              onChangeProjectName={ws.setProjectName}
              projectDescription={ws.projectDescription}
              onChangeProjectDescription={ws.setProjectDescription}
              archetypeLabel={ws.archetypeLabel}
              analysis={ws.analysis}
              selectedFeatureIds={ws.selectedFeatureIds}
              customFeatures={ws.customFeatures}
              featureById={ws.featureById}
              recommendations={ws.recommendations}
              completeness={ws.completeness}
              scopeEstimation={ws.scopeEstimation}
              dayRateUsd={ws.dayRateUsd}
              onChangeDayRateUsd={ws.handleChangeDayRateUsd}
              report={ws.discoveryReport}
              reportLoading={ws.reportLoading}
              reportError={ws.reportError}
              pdfExporting={ws.pdfExporting}
              onEditRequirements={() => ws.navigateTo('requirement_analysis')}
              onAnswerMissingQuestion={() => {
                ws.setAnalysisSubTab('questions');
                ws.navigateTo('requirement_analysis');
              }}
              onAddFeatures={() => ws.navigateTo('feature_library')}
              onToggleFeature={ws.handleToggleFeature}
              onSaveProject={ws.handleSaveCurrentProject}
              onGenerateReport={ws.handleGenerateReport}
              onUpdateReportSection={ws.handleUpdateReportSection}
              onExportPdf={ws.handleExportSummaryPdf}
            />
          )}

          {ws.activePage === 'settings' && (
            <SettingsView
              dayRateUsd={ws.dayRateUsd}
              onChangeDayRateUsd={ws.handleChangeDayRateUsd}
              defaultProjectTypeHint={ws.defaultProjectTypeHint}
              onChangeDefaultProjectTypeHint={ws.setDefaultProjectTypeHint}
              health={ws.health}
              savedProjects={ws.savedProjects}
              onClearSavedProjects={ws.handleClearAllSavedProjects}
            />
          )}
        </main>
      </div>

      <ToastContainer toasts={ws.toasts} onDismiss={ws.dismissToast} />
    </div>
  );
}
