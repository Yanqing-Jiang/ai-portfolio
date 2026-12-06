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
      {fortuneProject && (
        <section
          className="bg-[#12110F] text-[#F1EADF] antialiased border-t border-[#37332E]"
          style={{ colorScheme: 'dark' }}
          aria-labelledby="project-title-fortune-agent"
        >
          <div className="mx-auto max-w-[880px] px-4 min-[390px]:px-6 pt-12 sm:pt-16 pb-10 sm:pb-12 lg:px-10">
            <h1
              id="project-title-fortune-agent"
              className="text-3xl sm:text-4xl font-black tracking-[-0.03em] text-[#F1EADF] leading-tight"
            >
              Fortune Agent — BaZi Fortune Reading<span className="text-[#F04A32]">.</span>
            </h1>
            {fortuneProject.cardDescription && (
              <p className="mt-3 max-w-[60ch] text-[15px] sm:text-[16px] leading-[1.6] text-[#A8A096]">
                {fortuneProject.cardDescription}
              </p>
            )}
          </div>
        </section>
      )}
      {fortuneProject && <ProjectExtras project={fortuneProject} />}
    </>
  );
};

export default FortuneAgentIntroRoute;
