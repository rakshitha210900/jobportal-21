import React, { useState } from 'react';
import './JsProfileOverview.css';
import { ProfileCard } from './ProfileCard';
import fileIcon from '../assets/Employer/fileIcon.png';
import threedots from '../assets/ThreeDots.png';
import Arrow from '../assets/UpArrow.png';
import { Footer } from '../Components-LandingPage/Footer';
import { EHeader } from './EHeader';
import { useParams, useNavigate } from 'react-router-dom';
import { useJobs } from '../JobContext';
// ===== INTEGRATION CODE START =====
import { useEffect } from 'react';
import api from '../api/axios';

export const JsProfileOverview = () => {
  const { Alluser, addChatToSidebar } = useJobs(); 
  const { id } = useParams();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  // ===== INTEGRATION CODE START =====
  const [apiUser, setApiUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    const fetchUserFromAPI = async () => {
      try {
        setLoading(true);
        // FIXED: Use the existing /jobseekers/ endpoint (list)
        const response = await api.get('/jobseekers/');
        const users = response.data;
        
        // Find the user with matching ID from the list
        const foundUser = users.find(user => String(user.id) === String(id));
        
        if (foundUser) {
          setApiUser(foundUser);
          setApiError(null);
        } else {
          console.log('User not found in list');
          setApiError({ message: 'User not found' });
        }
      } catch (err) {
        console.log('API fetch failed, falling back to context', err);
        setApiError(err);
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchUserFromAPI();
    }
  }, [id]);
  // ===== INTEGRATION CODE END =====

  // Find user from context (fallback)
  const contextUser = Alluser?.find((user) => String(user.id) === String(id));
  
  // Use API user if available, otherwise use context user
  const userData = apiUser || contextUser;
  
  console.log("User data:", userData);

  const toggleDropdown = () => {
    setIsOpen(!isOpen);
  };

  const handleConnect = () => {
    if (userData) {
      addChatToSidebar(id);
      navigate(`/Job-portal/employer-chat/${id}`);
    }
  };

  if (loading) {
    return (
      <>
        <EHeader />
        <div className="profile-wrapper">
          <div className="profile-container">
            <h3>Loading profile...</h3>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  if (!userData) {
    return (
      <>
        <EHeader />
        <div className="profile-wrapper">
          <div className="profile-container">
            <h3>User Profile Not Found</h3>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  // Get the profile data - your API returns JobSeekerProfile directly
  const profileData = userData;

  return (
    <>
      <EHeader />
      <div className="profile-wrapper">
        <div className="profile-container">
          <div className="page-header">
            <h1>{profileData.full_name || "User"}'s Profile Overview</h1>
          </div>

          <div className="profile-card-placeholder">
            <ProfileCard user={userData} />
          </div>

          <div className="resume-section">
            <h3>Resume</h3>
            <div className="resume-box">
              <div className="resume-info">
                <img src={fileIcon} alt="PDF Icon" className="POverview-Resume-File-icon" />
                <div className="file-details">
                  <p className="file-name">{(profileData.full_name || "User")}_Resume.pdf</p>
                  <p className="file-meta">
                    Uploaded on: {profileData.resume_file ? "Available" : "Not uploaded"}
                  </p>
                </div>
              </div>
              <img src={threedots} alt="Menu" className="POverview-icon-more" />
            </div>
          </div>

          <div className="qualifications-section">
            <div className="dropdown-header" onClick={toggleDropdown}>
              <div>
                <h3>Qualifications</h3>
                <p className="sub-text">View skills and work experience.</p>
              </div>
              <img 
                src={Arrow} 
                alt="Arrow" 
                className={`arrow-icon ${isOpen ? '' : 'rotate'}`} 
              />
            </div>

            {isOpen && (
              <div className="dropdown-content">
                <div className="info-block">
                  <div className="block-header"><h4>Education</h4></div>
                  <p>
                    {profileData.educations && profileData.educations.length > 0 
                      ? profileData.educations.map(edu => 
                          `${edu.qualification_level} from ${edu.institution}`
                        ).join(", ")
                      : "No education details provided"}
                  </p>
                </div>

                <div className="info-block">
                  <div className="block-header"><h4>Skills</h4></div>
                  <ul className="skills-list">
                    {profileData.skills && profileData.skills.length > 0 ? (
                      profileData.skills.map((skill, index) => (
                        <li key={index}>
                          {skill.name}
                        </li>
                      ))
                    ) : (<li>No skills listed</li>)}
                  </ul>
                </div>

                <div className="info-block">
                  <div className="block-header"><h4>Experience</h4></div>
                  <div className="faded-text">
                    {profileData.experiences && profileData.experiences.length > 0 ? (
                      profileData.experiences.map((exp, index) => (
                        <div key={index}>
                          <strong>{exp.job_title || "Position"}</strong> at {exp.company_name || "Company"}
                          {exp.currently_working && " (Current)"}
                        </div>
                      ))
                    ) : (
                      profileData.total_experience_years ? 
                      `Experienced (${profileData.total_experience_years} years)` : 
                      "Fresher"
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="ready-to-work">
            <div className="toggle-content"><h4>Ready to work</h4></div>
            <div className="toggle-content">
              <p className="block-header">
                {profileData.ready_to_start_immediately ? "Yes" : "Not specified"}
              </p>
            </div>
          </div>
          
          <div className="footer-text">
            <button className='FindTalent-btn-view' onClick={handleConnect}>
              Chat with {profileData.full_name || "User"}
            </button>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};