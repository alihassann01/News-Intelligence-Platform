import PropTypes from 'prop-types';

export default function ResourceError({ message, onRetry }) {
  return (
    <div className="rounded border border-red-200 bg-red-50 p-4 text-red-700">
      <p role="alert">{message}</p>
      <button type="button" onClick={onRetry} className="mt-2 font-medium underline">Retry</button>
    </div>
  );
}

ResourceError.propTypes = {
  message: PropTypes.string.isRequired,
  onRetry: PropTypes.func.isRequired,
};
