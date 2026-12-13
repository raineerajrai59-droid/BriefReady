import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ToastContainer } from './components/ToastContainer';
import { AuthScreen } from './features/auth/AuthScreen';
import { DashboardView } from './features/dashboard/DashboardView';
import { WorkspacesView } from './features/workspaces/WorkspacesView';
import { NewProjectView } from './features/projects/NewProjectView';
import { ProjectHistoryView } from './features/projects/ProjectHistoryView';
import { RequirementAnalysisView } from './features/analysis/RequirementAnalysisView';
import { FeatureDiscoveryView } from './features/discovery/FeatureDiscoveryView';
import { TraceabilityView } from './features/traceability/TraceabilityView';
import { DocumentsView } from './features/documents/DocumentsView';
import { SettingsView } from './features/settings/SettingsView';
import { HelpSupportView } from './features/help/HelpSupportView';
import { useAuth } from './hooks/useAuth';
import { MAX_CHARS, useBriefReadyWorkspace } from './hooks/useBriefReadyWorkspace';

export default function App() {
  const auth = useAuth();
  const ws = useBriefReadyWorkspace({
    authToken: auth.token,
    isAuthenticated: auth.isAuthenticated,
    activeWorkspaceId: auth.activeWorkspaceId,
    userName: auth.user?.full_name,
  });

  if (auth.restoring) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F8FB] text-sm font-medium text-[#64748B]">
        Restoring BriefReady workspace...
      </div>
    );
  }

  // Show Welcome / Sign In / Continue as Guest screen on initial visit or when requested
  if (auth.accessMode === 'welcome' || auth.authModalOpen) {
    return (
      <>
        <AuthScreen
          onSignIn={auth.signIn}
          onRegister={auth.register}
          onForgotPassword={auth.requestReset}
          onContinueAsGuest={auth.continueAsGuest}
          canReturnToGuestWorkspace={auth.isGuest}
          onCancelToGuest={() => auth.setAuthModalOpen(false)}
        />
        <ToastContainer toasts={ws.toasts} onDismiss={ws.dismissToast} />
      </>
    );
  }

  const activeWorkspaceName = auth.isAuthenticated
    ? auth.workspaces.find((w) => w.id === auth.activeWorkspaceId)?.name || 'Personal Workspace'
    : 'Guest Workspace';

  return (
    <div className="flex min-h-screen bg-[#F8F8FB] text-[#181826]">
      {/* Persistent Collapsible Navigation Sidebar */}
      <Sidebar
        activePage={ws.activePage}
        onNavigate={ws.navigateTo}
        collapsed={ws.sidebarCollapsed}
        onToggleCollapse={() => ws.setSidebarCollapsed((v) => !v)}
        mobileOpen={ws.mobileMenuOpen}
        onCloseMobile={() => ws.setMobileMenuOpen(false)}
        selectedFeaturesCount={ws.selectedFeatureIds.length + ws.customFeatures.length}
        savedProjectsCount={ws.savedProjects.length}
        isAuthenticated={auth.isAuthenticated}
        onOpenAuth={() => auth.setAuthModalOpen(true)}
      />

      {/* Right Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activePage={ws.activePage}
          workspaceName={activeWorkspaceName}
          projectName={ws.projectName || (ws.analysis ? ws.archetypeLabel : '')}
          completenessPercent={ws.completeness ? ws.completeness.overall_percent : null}
          health={ws.health}
          isAuthenticated={auth.isAuthenticated}
          user={auth.user}
          notifications={ws.notifications}
          onMarkAllRead={ws.markAllNotificationsRead}
          onSearchGlobal={ws.searchGlobalItems}
          onOpenMobileMenu={() => ws.setMobileMenuOpen(true)}
          onCreateNewProject={ws.startNewProject}
          onNavigate={ws.navigateTo}
          onOpenAuth={() => auth.setAuthModalOpen(true)}
          onSignOut={() => void auth.signOut()}
        />

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {ws.activePage === 'dashboard' && (
            <DashboardView
              workspaceName={activeWorkspaceName}
              isAuthenticated={auth.isAuthenticated}
              guestProjectsCount={ws.guestProjects.length}
              onMigrateGuestProjects={ws.handleMigrateGuestProjects}
              projectName={ws.projectName}
              analysis={ws.analysis}
              clarificationStats={ws.clarificationStats}
              readinessInsights={ws.readinessInsights}
              dashboardStats={ws.dashboardStats}
              selectedFeaturesCount={ws.selectedFeatureIds.length + ws.customFeatures.length}
              archetypeLabel={ws.archetypeLabel}
              savedProjects={ws.savedProjects}
              documents={ws.documents}
              activityLog={ws.activityLog}
              onCreateNewProject={ws.startNewProject}
              onNavigate={ws.navigateTo}
              onJumpToQuestions={() => {
                ws.setAnalysisSubTab('questions');
                ws.navigateTo('requirement_analysis');
              }}
              onLaunchExample={ws.launchExample}
              onLoadSavedProject={(id, page) => void ws.handleLoadSavedProject(id, page)}
            />
          )}

          {ws.activePage === 'workspaces' && (
            <WorkspacesView
              isAuthenticated={auth.isAuthenticated}
              workspaces={auth.workspaces}
              activeWorkspaceId={auth.activeWorkspaceId}
              onSelectWorkspace={auth.setActiveWorkspaceId}
              onCreateWorkspace={auth.addWorkspace}
              savedProjects={ws.savedProjects}
              guestProjectsCount={ws.guestProjects.length}
              onMigrateGuestProjects={ws.handleMigrateGuestProjects}
              onOpenAuth={() => auth.setAuthModalOpen(true)}
              onLoadProject={(id) => void ws.handleLoadSavedProject(id)}
              onCreateNewProject={ws.startNewProject}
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
              isAuthenticated={auth.isAuthenticated}
              workspaces={auth.workspaces}
              activeWorkspaceId={auth.activeWorkspaceId}
              onChangeWorkspaceId={auth.setActiveWorkspaceId}
              maxChars={MAX_CHARS}
              loading={ws.loading}
              error={ws.error}
              health={ws.health}
              onAnalyse={() => void ws.runAnalysis()}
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
              readinessInsights={ws.readinessInsights}
              activeSubTab={ws.analysisSubTab}
              onChangeSubTab={ws.setAnalysisSubTab}
              selectedFindingId={ws.selectedFindingId}
              onSelectFinding={ws.setSelectedFindingId}
              commentsByFinding={ws.commentsByFinding}
              onAddComment={ws.handleAddFindingComment}
              onAnalyse={() => void ws.runAnalysis()}
              onUpdateFinding={ws.handleUpdateFinding}
              onAddRequirement={ws.handleAddRequirement}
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
              onContinueToSummary={() => ws.navigateTo('documents')}
            />
          )}

          {ws.activePage === 'traceability' && (
            <TraceabilityView
              analysis={ws.analysis}
              onInspectInGraph={(findingId) => {
                ws.setSelectedFindingId(findingId);
                ws.setAnalysisSubTab('requirements');
                ws.navigateTo('requirement_analysis');
              }}
              onInspectEvidence={(findingId) => {
                ws.setSelectedFindingId(findingId);
                ws.setAnalysisSubTab('evidence');
                ws.navigateTo('requirement_analysis');
              }}
              onStartNewProject={ws.startNewProject}
            />
          )}

          {ws.activePage === 'documents' && (
            <DocumentsView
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
              documents={ws.documents}
              activeProjectVersions={ws.activeProjectVersions}
              onEditRequirements={() => ws.navigateTo('requirement_analysis')}
              onAnswerMissingQuestion={() => {
                ws.setAnalysisSubTab('questions');
                ws.navigateTo('requirement_analysis');
              }}
              onAddFeatures={() => ws.navigateTo('feature_library')}
              onToggleFeature={ws.handleToggleFeature}
              onSaveProject={ws.handleSaveCurrentProject}
              onSaveDocumentVersion={ws.handleSaveDocumentVersion}
              onGenerateReport={ws.handleGenerateReport}
              onUpdateReportSection={ws.handleUpdateReportSection}
              onEditBriefSection={ws.handleEditBriefSection}
              onExportPdf={ws.handleExportSummaryPdf}
            />
          )}

          {ws.activePage === 'project_history' && (
            <ProjectHistoryView
              savedProjects={ws.savedProjects}
              activityLog={ws.activityLog}
              isAuthenticated={auth.isAuthenticated}
              onCreateNewProject={ws.startNewProject}
              onLoadProject={(id, page) => void ws.handleLoadSavedProject(id, page)}
              onDeleteProject={(id) => void ws.handleDeleteSavedProject(id)}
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
              isAuthenticated={auth.isAuthenticated}
              user={auth.user}
              onUpdatePassword={auth.updatePassword}
              onOpenAuth={() => auth.setAuthModalOpen(true)}
            />
          )}

          {ws.activePage === 'help_support' && (
            <HelpSupportView health={ws.health} onNavigate={ws.navigateTo} />
          )}
        </main>
      </div>

      <ToastContainer toasts={ws.toasts} onDismiss={ws.dismissToast} />
    </div>
  );
}
