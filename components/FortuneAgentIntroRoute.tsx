import React from 'react';
import { useNavigate } from 'react-router-dom';
import ProjectHelmet from './ProjectHelmet';
import ProjectExtras from './ProjectExtras';
import { FortuneAgentIntro } from './generativeUiDashboard/FortuneAgentIntro';
import { PROJECT_DATA } from '../constants';

const ALL_PROJECTS = PROJECT_DATA.flatMap((y) => y.projects);
const fortuneProject = ALL_PROJECTS.find((p) => p.id === 'fortune-agent');

const FortuneAgentIntroRoute: React.FC = () => {
  const navigate = useNavigate();
  const goExplore = () => navigate('/project/fortune-agent/explore');
  return (
    <>
      {fortuneProject && <ProjectHelmet project={fortuneProject} />}
      <FortuneAgentIntro onFinish={goExplore} onSkip={goExplore} />
      {fortuneProject && <ProjectExtras project={fortuneProject} />}
    </>
  );
};

export default FortuneAgentIntroRoute;
