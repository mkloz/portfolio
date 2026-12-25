import { useLocation, useNavigate } from 'react-router-dom';

/** Goes to a section of this page and puts it in the address, without a step more to go back through. */
export const useGoToSection = () => {
  const navigate = useNavigate();
  const { search, state } = useLocation();
  return (id: string) => void navigate({ search, hash: '#' + id }, { replace: true, state });
};
