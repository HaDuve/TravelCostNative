/* The root is English. Send German browsers to /de/, unless they came from
   this site and picked English themselves. Nothing is stored. */
if (/^de\b/i.test(navigator.language) && document.referrer.indexOf(location.origin + '/') !== 0) {
  location.replace('/de/' + location.hash);
}
